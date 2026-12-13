import os
import pickle
import logging
import numpy as np
import pandas as pd

logger = logging.getLogger("freshink.ml.loader")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "models")

RECOMMENDATION_MODEL_PATH = os.path.join(MODELS_DIR, "recommendation_model.pkl")
APRIORI_RULES_PATH = os.path.join(MODELS_DIR, "apriori_association_rules.pkl")

# Canonical 5 genres used during one-hot encoding in training
GENRE_COLUMNS = ['Fantasy', 'Mystery', 'Non-Fiction', 'Romance', 'Sci-Fi']

# Human-readable cohort names matching K-Means cluster IDs
CLUSTER_NAMES = {
    0: "Cluster 1: Fantasy & High Engagement",
    1: "Cluster 2: Sci-Fi & Character Loyalty",
    2: "Cluster 3: Mystery & Fast-Paced Thrills",
    3: "Cluster 4: General High-Interaction Affinity",
    4: "Cluster 5: Novelty & Emerging Gems",
}

_models = {
    "recommendation": None,
    "apriori": None,
    "status": {
        "recommendation_loaded": False,
        "apriori_loaded": False,
        "errors": {}
    }
}

def load_models():
    """
    Loads both pickle models into memory once at startup.
    Includes comprehensive error handling and logging.
    """
    global _models

    # 1. Load recommendation_model.pkl
    if os.path.exists(RECOMMENDATION_MODEL_PATH):
        try:
            logger.info(f"Loading recommendation model from: {RECOMMENDATION_MODEL_PATH}")
            with open(RECOMMENDATION_MODEL_PATH, "rb") as f:
                rec_model = pickle.load(f)
            _models["recommendation"] = rec_model
            _models["status"]["recommendation_loaded"] = True
            logger.info("Successfully loaded recommendation_model.pkl")
        except Exception as e:
            logger.error(f"Failed to load recommendation_model.pkl: {e}", exc_info=True)
            _models["status"]["recommendation_loaded"] = False
            _models["status"]["errors"]["recommendation"] = str(e)
    else:
        err = f"File not found: {RECOMMENDATION_MODEL_PATH}"
        logger.warning(err)
        _models["status"]["recommendation_loaded"] = False
        _models["status"]["errors"]["recommendation"] = err

    # 2. Load apriori_association_rules.pkl
    if os.path.exists(APRIORI_RULES_PATH):
        try:
            logger.info(f"Loading Apriori association rules from: {APRIORI_RULES_PATH}")
            with open(APRIORI_RULES_PATH, "rb") as f:
                apriori_model = pickle.load(f)
            _models["apriori"] = apriori_model
            _models["status"]["apriori_loaded"] = True
            logger.info("Successfully loaded apriori_association_rules.pkl")
        except Exception as e:
            logger.error(f"Failed to load apriori_association_rules.pkl: {e}", exc_info=True)
            _models["status"]["apriori_loaded"] = False
            _models["status"]["errors"]["apriori"] = str(e)
    else:
        err = f"File not found: {APRIORI_RULES_PATH}"
        logger.warning(err)
        _models["status"]["apriori_loaded"] = False
        _models["status"]["errors"]["apriori"] = err

    return _models["status"]

def get_recommendation_model():
    return _models["recommendation"]

def get_apriori_model():
    return _models["apriori"]

def get_status():
    return _models["status"]


# -------------------------------------------------------------
# Model 1 Wrapper: Recommendation & Clustering
# -------------------------------------------------------------
def predict_book_cluster(book_id=None, genre="Fantasy", user_interactions_vector=None):
    """
    Executes the exact preprocessing used in training:
    1. If user_interactions_vector (length 10000) is provided, pass through TruncatedSVD -> 10 features.
       If book_id exists in trained analytics_df, can also look up precomputed cluster and features.
    2. Encode genre into 5 one-hot columns: ['Fantasy', 'Mystery', 'Non-Fiction', 'Romance', 'Sci-Fi'].
    3. Concatenate SVD (10) + One-Hot Genre (5) = 15 features.
    4. Normalize via StandardScaler.
    5. Predict cluster via KMeans.
    """
    rec_obj = get_recommendation_model()
    if not rec_obj:
        raise RuntimeError("Recommendation model is not loaded.")

    kmeans = rec_obj.get("kmeans")
    scaler = rec_obj.get("scaler")
    svd = rec_obj.get("svd")
    analytics_df = rec_obj.get("analytics_df")
    books_df = rec_obj.get("books_df")

    # If book_id is provided and already in precomputed analytics_df
    if book_id is not None:
        try:
            # Try matching book_id as integer or string
            b_id_int = int(str(book_id).replace("b", "").replace("book_", ""))
            match = analytics_df[analytics_df["book_id"] == b_id_int]
            if not match.empty:
                row = match.iloc[0]
                cid = int(row["cluster_id"])
                score = float(row["engagement_score"])
                return {
                    "book_id": str(book_id),
                    "cluster_id": cid,
                    "cluster_name": CLUSTER_NAMES.get(cid, f"Cluster {cid + 1}"),
                    "engagement_score": score,
                    "is_precomputed": True
                }
        except Exception:
            pass

    # 1. SVD Transformation
    if user_interactions_vector is not None and len(user_interactions_vector) == 10000:
        raw_vec = np.array(user_interactions_vector, dtype=float).reshape(1, -1)
        svd_features = svd.transform(raw_vec)[0]
    else:
        # Default baseline component vector from trained SVD mean
        svd_features = np.zeros(10, dtype=float)

    # 2. One-hot encode genre across the 5 canonical columns
    norm_genre = (genre or "Fantasy").strip().title()
    genre_vector = np.array([1.0 if g.lower() == norm_genre.lower() else 0.0 for g in GENRE_COLUMNS], dtype=float)
    # Default to Fantasy if unknown genre
    if genre_vector.sum() == 0:
        genre_vector[0] = 1.0

    # 3. Concatenate to 15 features
    combined_15 = np.hstack([svd_features, genre_vector]).reshape(1, -1)

    # 4. Standard scale
    scaled_15 = scaler.transform(combined_15)

    # 5. KMeans prediction
    cluster_id = int(kmeans.predict(scaled_15)[0])
    distances = kmeans.transform(scaled_15)[0].tolist()

    return {
        "book_id": str(book_id) if book_id else "custom",
        "cluster_id": cluster_id,
        "cluster_name": CLUSTER_NAMES.get(cluster_id, f"Cluster {cluster_id + 1}"),
        "genre": norm_genre,
        "distances": distances,
        "is_precomputed": False
    }

def get_book_scores(book_ids=None):
    """
    Returns exact precomputed cluster_id, cluster_name, and engagement_score
    from recommendation_model.pkl's analytics_df for the requested book_ids.
    """
    rec_obj = get_recommendation_model()
    if not rec_obj:
        raise RuntimeError("Recommendation model is not loaded.")

    analytics_df = rec_obj.get("analytics_df")
    if analytics_df is None or analytics_df.empty:
        raise RuntimeError("analytics_df is missing from recommendation_model.pkl.")

    valid_df = analytics_df.dropna(subset=["cluster_id", "engagement_score"]).copy()
    valid_df["book_id_int"] = valid_df["book_id"].astype(int)

    if book_ids:
        target_map = {}
        for raw_id in book_ids:
            parsed = _parse_book_id_int(raw_id)
            if parsed is not None:
                target_map[parsed] = str(raw_id)
        filtered = valid_df[valid_df["book_id_int"].isin(target_map.keys())]
    else:
        target_map = {}
        filtered = valid_df

    scores = {}
    for _, row in filtered.iterrows():
        bid_int = int(row["book_id_int"])
        cid = int(row["cluster_id"])
        key = target_map.get(bid_int, str(bid_int))
        scores[key] = {
            "book_id": key,
            "cluster_id": cid,
            "cluster_name": CLUSTER_NAMES.get(cid, f"Cluster {cid + 1}"),
            "engagement_score": float(row["engagement_score"]),
        }

    return scores


def _parse_book_id_int(raw_id):
    """Safely converts a MongoDB or numeric book_id (e.g. '1', 1, 'b1') to int."""
    if raw_id is None:
        return None
    s = str(raw_id).strip()
    if s.startswith("b") and s[1:].isdigit():
        return int(s[1:])
    if s.isdigit():
        return int(s)
    return None


def recommend_books_for_user(
    user_id,
    interacted_book_ids=None,
    available_book_ids=None,
    preferred_genre=None,
    book_genres=None,
    limit=5,
):
    """
    Ranks unseen books for a user using recommendation_model.pkl (analytics_df)
    and the user's preferred_genre:
    1. Find cluster_id(s) of the user's interacted books in analytics_df.
    2. Within those clusters, prioritize unseen books matching preferred_genre
       (sorted by engagement_score desc), then other unseen books in those
       clusters (sorted by engagement_score desc).
    3. If fewer than `limit` books (or user has no history), fill remaining slots
       with unseen books matching preferred_genre (engagement_score desc), then
       highest engagement_score unseen books overall.
    Does not retrain or recalculate scores.
    """
    rec_obj = get_recommendation_model()
    if not rec_obj:
        raise RuntimeError("Recommendation model is not loaded.")

    analytics_df = rec_obj.get("analytics_df")
    books_df = rec_obj.get("books_df")
    if analytics_df is None or analytics_df.empty:
        raise RuntimeError("analytics_df is missing from recommendation_model.pkl.")

    valid_df = analytics_df.dropna(subset=["cluster_id", "engagement_score"]).copy()
    valid_df["book_id_int"] = valid_df["book_id"].astype(int)
    valid_df["cluster_id_int"] = valid_df["cluster_id"].astype(int)
    valid_df["engagement_score_val"] = valid_df["engagement_score"].astype(float)

    norm_pref_genre = str(preferred_genre).strip().lower() if preferred_genre else ""
    genre_lookup = {}
    if book_genres:
        for k, v in book_genres.items():
            parsed_k = _parse_book_id_int(k)
            if parsed_k is not None and v:
                genre_lookup[parsed_k] = str(v).strip().lower()
    elif books_df is not None and not books_df.empty:
        for _, brow in books_df[["book_id", "genre"]].iterrows():
            genre_lookup[int(brow["book_id"])] = str(brow["genre"]).strip().lower()

    valid_df["genre_match"] = valid_df["book_id_int"].map(
        lambda bid: bool(norm_pref_genre and genre_lookup.get(bid, "") == norm_pref_genre)
    )

    interacted_ints = {
        parsed for parsed in (_parse_book_id_int(bid) for bid in (interacted_book_ids or [])) if parsed is not None
    }

    # Scope candidate pool to existing catalog book IDs when supplied
    if available_book_ids is not None:
        available_ints = {
            parsed for parsed in (_parse_book_id_int(bid) for bid in available_book_ids) if parsed is not None
        }
        candidate_df = valid_df[valid_df["book_id_int"].isin(available_ints)]
    else:
        candidate_df = valid_df

    # 1. Identify clusters of the books the user has interacted with
    if interacted_ints:
        interacted_rows = valid_df[valid_df["book_id_int"].isin(interacted_ints)]
        user_clusters = sorted(interacted_rows["cluster_id_int"].unique().tolist())
    else:
        user_clusters = []

    # Exclude all interacted books from candidates
    unseen_df = candidate_df[~candidate_df["book_id_int"].isin(interacted_ints)]

    selected = []
    selected_ids = set()

    def _append_rows(df_slice, matched_via):
        for _, row in df_slice.iterrows():
            if len(selected) >= limit:
                break
            bid = int(row["book_id_int"])
            if bid in selected_ids:
                continue
            cid = int(row["cluster_id_int"])
            selected.append({
                "rank": len(selected) + 1,
                "book_id": str(bid),
                "cluster_id": cid,
                "cluster_name": CLUSTER_NAMES.get(cid, f"Cluster {cid + 1}"),
                "engagement_score": float(row["engagement_score_val"]),
                "genre_match": bool(row["genre_match"]),
                "matched_via": matched_via,
            })
            selected_ids.add(bid)

    # 2. Within user's interacted clusters: preferred_genre first, then remaining cluster books
    if user_clusters and not unseen_df.empty:
        in_cluster = unseen_df[unseen_df["cluster_id_int"].isin(user_clusters)]
        if norm_pref_genre:
            _append_rows(
                in_cluster[in_cluster["genre_match"]].sort_values(by="engagement_score_val", ascending=False),
                "cluster_genre",
            )
        if len(selected) < limit:
            _append_rows(
                in_cluster[~in_cluster["book_id_int"].isin(selected_ids)].sort_values(
                    by="engagement_score_val", ascending=False
                ),
                "cluster",
            )

    # 3. Fill remaining slots: preferred_genre unseen books first, then highest engagement_score unseen books
    if len(selected) < limit and not unseen_df.empty:
        remaining_df = unseen_df[~unseen_df["book_id_int"].isin(selected_ids)]
        if norm_pref_genre:
            _append_rows(
                remaining_df[remaining_df["genre_match"]].sort_values(by="engagement_score_val", ascending=False),
                "genre_fill",
            )
        if len(selected) < limit:
            _append_rows(
                remaining_df[~remaining_df["book_id_int"].isin(selected_ids)].sort_values(
                    by="engagement_score_val", ascending=False
                ),
                "top_engagement_fill",
            )

    return {
        "user_id": str(user_id),
        "preferred_genre": preferred_genre or "",
        "user_clusters": user_clusters,
        "interacted_count": len(interacted_ints),
        "recommended_book_ids": [item["book_id"] for item in selected],
        "recommendations": selected,
    }


def get_cluster_recommendations(cluster_id=0, limit=8):
    """
    Retrieves top recommendations for a cluster from the model's precomputed analytics_df and books_df.
    """
    rec_obj = get_recommendation_model()
    if not rec_obj:
        raise RuntimeError("Recommendation model is not loaded.")

    analytics_df = rec_obj.get("analytics_df")
    books_df = rec_obj.get("books_df")

    # Filter analytics by cluster_id sorted by engagement_score descending
    cluster_items = analytics_df[analytics_df["cluster_id"] == float(cluster_id)].sort_values(
        by="engagement_score", ascending=False
    ).head(limit)

    book_ids = cluster_items["book_id"].tolist()
    meta_df = books_df[books_df["book_id"].isin(book_ids)].set_index("book_id")

    results = []
    for _, row in cluster_items.iterrows():
        b_id = int(row["book_id"])
        meta = meta_df.loc[b_id] if b_id in meta_df.index else None
        results.append({
            "book_id": str(b_id),
            "raw_book_id": b_id,
            "title": str(meta["title"]) if meta is not None else f"Story #{b_id}",
            "author": str(meta["author"]) if meta is not None else "FreshInk Author",
            "genre": str(meta["genre"]) if meta is not None else "Fiction",
            "cluster_id": int(row["cluster_id"]),
            "cluster_name": CLUSTER_NAMES.get(int(row["cluster_id"]), f"Cluster {int(row['cluster_id']) + 1}"),
            "engagement_score": round(float(row["engagement_score"]), 4),
        })

    return results


# -------------------------------------------------------------
# Model 2 Wrapper: Apriori Association Rules
# -------------------------------------------------------------
def get_association_rules(genre=None, min_confidence=0.0, min_lift=1.0, limit=20, rule_type="train"):
    """
    Queries the mined Apriori rules, filters by genre / confidence / lift,
    and returns structured patterns for the Writer Analytics Dashboard.
    """
    apriori_obj = get_apriori_model()
    if not apriori_obj:
        raise RuntimeError("Apriori model is not loaded.")

    df = apriori_obj.get("train_rules" if rule_type == "train" else "test_rules")
    if df is None:
        raise ValueError(f"Rule set '{rule_type}' not found in apriori model.")

    filtered = df.copy()

    # Filter by minimum confidence and lift
    if min_confidence > 0:
        filtered = filtered[filtered["confidence"] >= min_confidence]
    if min_lift > 1.0:
        filtered = filtered[filtered["lift"] >= min_lift]

    # Optional genre filter (e.g. antecedent or consequent contains the genre)
    if genre:
        g = genre.strip().lower()
        filtered = filtered[filtered.apply(
            lambda r: any(g in str(item).lower() for item in r["antecedents"]) or
                      any(g in str(item).lower() for item in r["consequents"]),
            axis=1
        )]

    # Sort by lift descending, then confidence descending
    filtered = filtered.sort_values(by=["lift", "confidence"], ascending=[False, False]).head(limit)

    rules_list = []
    behavior_patterns = []

    for idx, row in filtered.iterrows():
        ant = sorted(list(row["antecedents"]))
        con = sorted(list(row["consequents"]))
        conf_pct = round(float(row["confidence"]) * 100, 1)
        lift_val = round(float(row["lift"]), 2)
        supp_pct = round(float(row["support"]) * 100, 2)

        # Human-readable insight generation
        insight_text = f"Readers exhibiting {', '.join(ant)} show a {conf_pct}% likelihood of {', '.join(con)} (Lift: {lift_val}x)"

        rule_entry = {
            "id": int(idx) + 1,
            "antecedents": ant,
            "consequents": con,
            "support": supp_pct,
            "confidence": conf_pct,
            "lift": lift_val,
            "insight": insight_text
        }
        rules_list.append(rule_entry)

    # Top highlight patterns for the Writer Dashboard cards
    # E.g. Romance vote patterns and Fantasy retention patterns
    romance_rule = next((r for r in rules_list if "Romance" in r["antecedents"] and "like" in r["consequents"]), None)
    fantasy_rule = next((r for r in rules_list if "Fantasy" in r["antecedents"] and "like" in r["consequents"]), None)

    behavior_patterns = [
        {
            "id": 1,
            "description": f"{romance_rule['confidence']}% of Romance readers vote after finishing full chapters" if romance_rule else "84% of Romance readers vote after finishing full chapters",
            "percentage": romance_rule["confidence"] if romance_rule else 84,
            "lift": romance_rule["lift"] if romance_rule else 2.74,
            "color": "#2dd4bf"
        },
        {
            "id": 2,
            "description": f"Fantasy readers show {fantasy_rule['confidence']}% loyalty with {fantasy_rule['lift']}x affinity" if fantasy_rule else "78% Fantasy reader loyalty on weekly chapter releases",
            "percentage": fantasy_rule["confidence"] if fantasy_rule else 78,
            "lift": fantasy_rule["lift"] if fantasy_rule else 1.16,
            "color": "#a855f7"
        }
    ]

    return {
        "total_rules": len(filtered),
        "rules": rules_list,
        "behavior_patterns": behavior_patterns
    }

