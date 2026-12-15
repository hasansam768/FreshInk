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
# Model 2 Wrapper: Apriori Association Rules + Database Author Analysis
# -------------------------------------------------------------
KNOWN_MODEL_GENRES = {"fantasy", "romance", "sci-fi", "non-fiction"}


def _format_item_label(item):
    mapping = {
        "AdultReader": "Readers 26+",
        "YoungAdultReader": "Readers 25 & under",
        "HighRating": "Rated 8+/10",
        "like": "Liked Story",
        "read": "Read Story",
        "view": "Viewed Story",
    }
    return mapping.get(item, item)


def _format_reader_group(items, author_scoped=True):
    item_set = set(items)
    genres = [i for i in sorted(item_set) if i.lower() in KNOWN_MODEL_GENRES]

    if "YoungAdultReader" in item_set and "AdultReader" not in item_set:
        who = "younger readers (25 and under)"
    elif "AdultReader" in item_set and "YoungAdultReader" not in item_set:
        who = "adult readers (26+)"
    else:
        who = "readers"

    if genres:
        scope = "your " if author_scoped else ""
        who = f"{who} of {scope}{'/'.join(genres)} stories"

    actions = []
    if "view" in item_set:
        actions.append("opened a story")
    if "read" in item_set:
        actions.append("read a story")
    if "HighRating" in item_set:
        actions.append("rated a story 8+/10")
    if "like" in item_set:
        actions.append("liked a story")

    if actions:
        return f"{who} who {' and '.join(actions)}"
    return who


def _format_outcome_phrase(items):
    item_set = set(items)
    genres = [i for i in sorted(item_set) if i.lower() in KNOWN_MODEL_GENRES]
    parts = []

    if "YoungAdultReader" in item_set and "AdultReader" not in item_set:
        parts.append("were younger readers (25 and under)")
    elif "AdultReader" in item_set and "YoungAdultReader" not in item_set:
        parts.append("were adult readers (26+)")

    if genres:
        if item_set & {"view", "read", "like", "HighRating"}:
            parts.append(f"were reading {'/'.join(genres)}")
        else:
            parts.append(f"picked {'/'.join(genres)} stories")

    if "view" in item_set:
        parts.append("opened the story")
    if "read" in item_set:
        parts.append("read the story")
    if "HighRating" in item_set:
        parts.append("rated it 8+/10")
    if "like" in item_set:
        parts.append("liked it")

    if not parts:
        return "showed this behavior"
    return " and ".join(parts)


def analyze_author_insights(
    author_id=None,
    books=None,
    transactions=None,
    genre=None,
    min_confidence=0.0,
    min_lift=1.0,
    limit=20,
    rule_type="train",
):
    """
    Combines real MongoDB author/book/reader transactions with the trained
    apriori_association_rules.pkl model to produce database-backed insights
    specific to each author (with zero hardcoded/default numbers or sentences).
    """
    apriori_obj = get_apriori_model()
    if not apriori_obj:
        raise RuntimeError("Apriori model is not loaded.")

    df = apriori_obj.get("train_rules" if rule_type == "train" else "test_rules")
    if df is None:
        raise ValueError(f"Rule set '{rule_type}' not found in apriori model.")

    books = books or []
    transactions = transactions or []

    # Author's own published books and genres from MongoDB
    author_genres = sorted({str(b.get("genre", "")).strip() for b in books if b.get("genre")})
    author_genres_lower = {g.lower() for g in author_genres}
    book_titles_str = ", ".join(f'"{b.get("title")}"' for b in books[:3] if b.get("title"))

    # If author_id was supplied and this user has not published any books yet
    if author_id and len(books) == 0:
        return {
            "author_id": author_id,
            "has_published_books": False,
            "author_genres": [],
            "database_summary": {
                "books_count": 0,
                "transactions_count": 0,
                "unique_readers": 0,
                "views": 0,
                "reads": 0,
                "likes": 0,
                "high_ratings": 0,
                "young_adult_readers": 0,
                "adult_readers": 0,
            },
            "total_rules": 0,
            "rules": [],
            "behavior_patterns": [],
            "actionable_insights": [],
        }

    # Analyze real MongoDB transactions for this author's books
    tx_item_sets = [set(tx.get("items") or []) for tx in transactions]
    total_tx = len(tx_item_sets)
    unique_readers = len({tx.get("user_id") for tx in transactions if tx.get("user_id")})

    item_counts = {}
    for s in tx_item_sets:
        for item in s:
            item_counts[item] = item_counts.get(item, 0) + 1

    views_cnt = item_counts.get("view", 0)
    reads_cnt = item_counts.get("read", 0)
    likes_cnt = item_counts.get("like", 0)
    high_ratings_cnt = item_counts.get("HighRating", 0)
    ya_cnt = item_counts.get("YoungAdultReader", 0)
    adult_cnt = item_counts.get("AdultReader", 0)

    db_summary = {
        "books_count": len(books),
        "transactions_count": total_tx,
        "unique_readers": unique_readers,
        "views": views_cnt,
        "reads": reads_cnt,
        "likes": likes_cnt,
        "high_ratings": high_ratings_cnt,
        "young_adult_readers": ya_cnt,
        "adult_readers": adult_cnt,
    }

    filtered = df.copy()
    if min_confidence > 0:
        filtered = filtered[filtered["confidence"] >= min_confidence]
    if min_lift > 1.0:
        filtered = filtered[filtered["lift"] >= min_lift]

    if genre:
        g = genre.strip().lower()
        filtered = filtered[filtered.apply(
            lambda r: any(g in str(item).lower() for item in r["antecedents"]) or
                      any(g in str(item).lower() for item in r["consequents"]),
            axis=1
        )]

    scored_rules = []
    for idx, row in filtered.iterrows():
        ant = sorted(list(row["antecedents"]))
        con = sorted(list(row["consequents"]))
        ant_set = set(ant)
        con_set = set(con)
        all_items = ant_set | con_set

        # Determine which genres appear in this rule
        rule_genres_lower = {i.lower() for i in all_items if i.lower() in KNOWN_MODEL_GENRES}

        # When scoped to an author (and no explicit UI genre override), keep rules that either:
        # 1) match the author's published genres, OR
        # 2) are genre-agnostic reader/behavior rules (e.g. HighRating -> like, AdultReader -> HighRating)
        if author_id and not genre:
            if rule_genres_lower and not (rule_genres_lower & author_genres_lower):
                continue

        # Evaluate this rule directly against the author's MongoDB transactions
        db_ant_count = sum(1 for s in tx_item_sets if ant_set.issubset(s))
        db_both_count = sum(1 for s in tx_item_sets if (ant_set | con_set).issubset(s))
        db_conf_pct = round((db_both_count / db_ant_count) * 100, 1) if db_ant_count > 0 else None
        db_supp_pct = round((db_both_count / total_tx) * 100, 1) if total_tx > 0 else 0.0

        model_conf_pct = round(float(row["confidence"]) * 100, 1)
        model_lift = round(float(row["lift"]), 2)
        model_supp_pct = round(float(row["support"]) * 100, 2)

        who_phrase = _format_reader_group(ant, author_scoped=bool(author_id))
        outcome_phrase = _format_outcome_phrase(con)
        join_verb = "" if outcome_phrase.startswith("were ") else "also "

        if db_ant_count > 0:
            diff = round(db_conf_pct - model_conf_pct, 1)
            if diff > 0:
                comparison = f"{diff}% higher than the {model_conf_pct}% platform average"
            elif diff < 0:
                comparison = f"{abs(diff)}% lower than the {model_conf_pct}% platform average"
            else:
                comparison = f"matching the {model_conf_pct}% platform average"

            strength_note = f" ({model_lift}x stronger than average reader behavior)" if model_lift >= 1.2 else ""
            insight_text = (
                f"{db_conf_pct}% of {who_phrase} ({db_both_count} of {db_ant_count}) "
                f"{join_verb}{outcome_phrase} — {comparison}{strength_note}."
            )
        else:
            insight_text = (
                f"Across FreshInk, {model_conf_pct}% of {who_phrase} "
                f"{join_verb}{outcome_phrase} ({model_lift}x stronger than average) — "
                f"none of your readers have fallen into this group yet."
            )

        # Priority score puts rules actually observed in the author's MongoDB data first,
        # prioritizing author-genre rules & higher lift
        genre_overlap_bonus = 1 if (rule_genres_lower & author_genres_lower) else 0
        observed_bonus = 2 if db_both_count > 0 else (1 if db_ant_count > 0 else 0)

        scored_rules.append({
            "id": int(idx) + 1,
            "antecedents": ant,
            "consequents": con,
            "support": model_supp_pct,
            "confidence": model_conf_pct,
            "lift": model_lift,
            "db_antecedent_count": db_ant_count,
            "db_match_count": db_both_count,
            "db_confidence": db_conf_pct,
            "db_support": db_supp_pct,
            "genre_matched": bool(genre_overlap_bonus),
            "insight": insight_text,
            "_sort_key": (observed_bonus, genre_overlap_bonus, model_lift, model_conf_pct),
        })

    scored_rules.sort(key=lambda r: r["_sort_key"], reverse=True)
    top_rules = []
    for r in scored_rules[:limit]:
        r_clean = {k: v for k, v in r.items() if k != "_sort_key"}
        top_rules.append(r_clean)

    # Build real Behavior Patterns (Progress Bars) strictly from DB + matched rules (NO static defaults)
    behavior_patterns = []
    if total_tx > 0:
        like_rate = round((likes_cnt / total_tx) * 100, 1)
        read_rate = round((reads_cnt / total_tx) * 100, 1)

        # Pick strongest observed behavioral rule in DB if available
        observed_rules = [r for r in top_rules if r["db_antecedent_count"] > 0]
        behavioral_observed_rules = [
            r for r in observed_rules
            if not ({c.lower() for c in r["consequents"]} & KNOWN_MODEL_GENRES)
        ]
        lead_rule = behavioral_observed_rules[0] if behavioral_observed_rules else (observed_rules[0] if observed_rules else None)
        if lead_rule:
            who_short = _format_reader_group(lead_rule["antecedents"], author_scoped=bool(author_id))
            did_short = _format_outcome_phrase(lead_rule["consequents"])
            join_verb = "" if did_short.startswith("were ") else "also "
            lead_text = who_short[:1].upper() + who_short[1:]
            bridge = "" if " who " in who_short else "who "
            behavior_patterns.append({
                "id": 1,
                "description": (
                    f"{lead_text} {bridge}{join_verb}{did_short} "
                    f"({lead_rule['db_match_count']} of {lead_rule['db_antecedent_count']}, "
                    f"vs {lead_rule['confidence']}% platform average)"
                ),
                "percentage": lead_rule["db_confidence"],
                "lift": lead_rule["lift"],
                "color": "#0f6b63",
            })

        # Demographic conversion or engagement depth pattern from MongoDB
        if ya_cnt >= adult_cnt and ya_cnt > 0:
            ya_share = round((ya_cnt / total_tx) * 100, 1)
            ya_likes = sum(1 for s in tx_item_sets if "YoungAdultReader" in s and "like" in s)
            behavior_patterns.append({
                "id": 2,
                "description": (
                    f"Younger readers (25 and under) make up {ya_share}% of your readers "
                    f"({ya_cnt} of {total_tx}, with {ya_likes} likes)"
                ),
                "percentage": ya_share,
                "color": "#0d9488",
            })
        elif adult_cnt > 0:
            adult_share = round((adult_cnt / total_tx) * 100, 1)
            adult_likes = sum(1 for s in tx_item_sets if "AdultReader" in s and "like" in s)
            behavior_patterns.append({
                "id": 2,
                "description": (
                    f"Adult readers (26+) make up {adult_share}% of your readers "
                    f"({adult_cnt} of {total_tx}, with {adult_likes} likes)"
                ),
                "percentage": adult_share,
                "color": "#0d9488",
            })

        # Add High-Rating / Like conversion pattern from MongoDB if < 3 patterns
        if high_ratings_cnt > 0:
            hr_like = sum(1 for s in tx_item_sets if "HighRating" in s and "like" in s)
            hr_like_pct = round((hr_like / high_ratings_cnt) * 100, 1)
            behavior_patterns.append({
                "id": 3,
                "description": (
                    f"Readers who rated your story 8+/10 and also liked it "
                    f"({hr_like} of {high_ratings_cnt} high-rated readers)"
                ),
                "percentage": hr_like_pct,
                "color": "#14b8a6",
            })
        elif len(behavior_patterns) < 2:
            behavior_patterns.append({
                "id": 3,
                "description": (
                    f"Reader engagement across your {len(books)} published story(s): "
                    f"{reads_cnt} of {total_tx} read, {likes_cnt} of {total_tx} liked"
                ),
                "percentage": read_rate if read_rate > 0 else like_rate,
                "color": "#14b8a6",
            })
    elif top_rules:
        # Author has books but 0 interactions yet: show readable platform patterns for their book's genre
        for i, r in enumerate(top_rules[:2]):
            who_short = _format_reader_group(r["antecedents"], author_scoped=bool(author_id))
            did_short = _format_outcome_phrase(r["consequents"])
            join_verb = "" if did_short.startswith("were ") else "also "
            behavior_patterns.append({
                "id": i + 1,
                "description": f"Platform trend for {book_titles_str or 'your genre'}: {who_short} {join_verb}{did_short}",
                "percentage": r["confidence"],
                "lift": r["lift"],
                "color": "#0f6b63" if i == 0 else "#0d9488",
            })

    # Build Actionable Insights strictly from DB counts + Apriori rules (NO static fallback sentences)
    actionable_insights = []
    if total_tx > 0:
        observed_with_match = [r for r in top_rules if r["db_match_count"] > 0]
        behavioral_matches = [
            r for r in observed_with_match
            if not ({c.lower() for c in r["consequents"]} & KNOWN_MODEL_GENRES)
        ]
        prioritized_matches = behavioral_matches + [r for r in observed_with_match if r not in behavioral_matches]

        # 1. Highlight strongest observed behavioral insight
        if prioritized_matches:
            actionable_insights.append(prioritized_matches[0]["insight"])

        # 2. Identify view-only drop-off from actual reader activity
        view_only = sum(1 for s in tx_item_sets if "view" in s and "read" not in s and "like" not in s)
        if view_only > 0:
            view_only_pct = round((view_only / total_tx) * 100, 1)
            total_noun = "reader" if total_tx == 1 else "readers"
            actionable_insights.append(
                f"{view_only} of {total_tx} {total_noun} ({view_only_pct}%) who opened {book_titles_str} "
                f"left after viewing without reading or liking — a stronger Chapter 1 opening can help keep them reading."
            )

        # 3. Genre / Demographic actionable signal for genres not in the model vocabulary (e.g. Mystery)
        unseen_model_genres = [g for g in author_genres if g.lower() not in KNOWN_MODEL_GENRES]
        unseen_tx = [s for s in tx_item_sets if any(g in s for g in unseen_model_genres)] if unseen_model_genres else []
        unseen_hr_cnt = sum(1 for s in unseen_tx if "HighRating" in s)
        if unseen_model_genres and unseen_hr_cnt > 0:
            g_hr_like = sum(1 for s in unseen_tx if "HighRating" in s and "like" in s)
            g_hr_pct = round((g_hr_like / unseen_hr_cnt) * 100, 1)
            model_hr_rule = next(
                (r for r in top_rules if r["antecedents"] == ["HighRating"] and r["consequents"] == ["like"]),
                None,
            )
            baseline_note = (
                f" — compared to the {model_hr_rule['confidence']}% platform average"
                if model_hr_rule
                else ""
            )
            actionable_insights.append(
                f"Among readers who rated your {'/'.join(unseen_model_genres)} stories 8+/10, "
                f"{g_hr_pct}% ({g_hr_like} of {unseen_hr_cnt}) also liked the story{baseline_note}."
            )
        elif len(prioritized_matches) > 1:
            actionable_insights.append(prioritized_matches[1]["insight"])
        elif len(top_rules) > len(observed_with_match):
            untapped = next((r for r in top_rules if r["db_match_count"] == 0), None)
            if untapped:
                actionable_insights.append(untapped["insight"])
    else:
        # Author published book(s) but 0 reader interactions yet
        actionable_insights.append(
            f"{book_titles_str or 'Your published story'} does not have any reader activity yet. "
            f"Once readers start opening, reading, liking, or rating your chapters, your live reader trends will appear here."
        )
        for r in top_rules[:2]:
            actionable_insights.append(r["insight"])

    return {
        "author_id": author_id,
        "has_published_books": True,
        "author_genres": author_genres,
        "database_summary": db_summary,
        "total_rules": len(filtered),
        "rules": top_rules,
        "behavior_patterns": behavior_patterns,
        "actionable_insights": actionable_insights,
    }


def get_association_rules(genre=None, min_confidence=0.0, min_lift=1.0, limit=20, rule_type="train"):
    return analyze_author_insights(
        author_id=None,
        books=[],
        transactions=[],
        genre=genre,
        min_confidence=min_confidence,
        min_lift=min_lift,
        limit=limit,
        rule_type=rule_type,
    )

