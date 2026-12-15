import sys
import os
from contextlib import asynccontextmanager
from typing import Dict, List, Optional

# Ensure ml_service directory is in sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from model_loader import (
    load_models,
    get_status,
    predict_book_cluster,
    get_cluster_recommendations,
    get_book_scores,
    recommend_books_for_user,
    get_association_rules,
    analyze_author_insights,
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load each pickle model once at startup
    load_models()
    yield

app = FastAPI(
    title="FreshInk ML Inference Service",
    description="Dedicated FastAPI service serving Recommendation (K-Means + SVD) and Apriori Association Rules",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------
# Request / Response Schemas
# ------------------------------------------------------------------
class PredictClusterRequest(BaseModel):
    book_id: Optional[str] = Field(default=None, description="Optional book ID (e.g. '1' or '482')")
    genre: Optional[str] = Field(default="Fantasy", description="Book genre ('Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction')")
    user_interactions_vector: Optional[List[float]] = Field(default=None, description="Optional 10,000-dim interaction vector")


class PersonalizedRecommendationsRequest(BaseModel):
    user_id: str = Field(..., description="Logged-in MongoDB user_id")
    interacted_book_ids: List[str] = Field(default_factory=list, description="Book IDs the user has interacted with")
    available_book_ids: Optional[List[str]] = Field(default=None, description="Optional catalog book IDs to filter candidates")
    preferred_genre: Optional[str] = Field(default=None, description="User's preferred genre from MongoDB")
    book_genres: Optional[Dict[str, str]] = Field(default=None, description="Optional map of book_id -> genre from MongoDB")
    limit: int = Field(default=5, ge=1, le=20, description="Number of recommended books to return")


class BookScoresRequest(BaseModel):
    book_ids: List[str] = Field(default_factory=list, description="Book IDs to retrieve model scores for")


class AuthorTransaction(BaseModel):
    user_id: Optional[str] = None
    book_id: Optional[str] = None
    items: List[str] = Field(default_factory=list)


class AuthorBookInfo(BaseModel):
    book_id: str
    title: str
    genre: str


class AuthorInsightsRequest(BaseModel):
    author_id: Optional[str] = None
    books: List[AuthorBookInfo] = Field(default_factory=list)
    transactions: List[AuthorTransaction] = Field(default_factory=list)
    genre: Optional[str] = None
    min_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    min_lift: float = Field(default=1.0, ge=0.0)
    limit: int = Field(default=20, ge=1, le=100)
    rule_type: str = Field(default="train", pattern="^(train|test)$")

# ------------------------------------------------------------------
# Health Endpoint
# ------------------------------------------------------------------
@app.get("/health")
def health():
    status = get_status()
    all_ok = status["recommendation_loaded"] and status["apriori_loaded"]
    return {
        "status": "healthy" if all_ok else "degraded",
        "service": "FreshInk ML Microservice",
        "port": 5001,
        "models": {
            "recommendation_model": "loaded" if status["recommendation_loaded"] else "error",
            "apriori_rules": "loaded" if status["apriori_loaded"] else "error"
        },
        "errors": status["errors"]
    }

# ------------------------------------------------------------------
# Model 1 Endpoints: Recommendation & Clustering
# ------------------------------------------------------------------
@app.post("/recommendations/book-scores")
def book_scores(payload: BookScoresRequest):
    """
    Returns cluster_id, cluster_name, and engagement_score directly from recommendation_model.pkl.
    """
    try:
        scores = get_book_scores(payload.book_ids)
        return {"success": True, "scores": scores}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/recommendations/personalized")
def personalized_recommendations(payload: PersonalizedRecommendationsRequest):
    """
    Returns top N unseen book IDs ranked by the trained recommendation_model.pkl
    based on the clusters of the user's interacted books and engagement_score.
    """
    try:
        result = recommend_books_for_user(
            user_id=payload.user_id,
            interacted_book_ids=payload.interacted_book_ids,
            available_book_ids=payload.available_book_ids,
            preferred_genre=payload.preferred_genre,
            book_genres=payload.book_genres,
            limit=payload.limit,
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/recommendations/predict-cluster")
def predict_cluster(payload: PredictClusterRequest):
    """
    Exposes the recommendation model: transforms features and predicts K-Means cluster.
    """
    try:
        result = predict_book_cluster(
            book_id=payload.book_id,
            genre=payload.genre,
            user_interactions_vector=payload.user_interactions_vector
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/recommendations/cluster-peers")
def cluster_peers(
    cluster_id: int = Query(default=0, ge=0, le=4, description="Target cluster ID (0 to 4)"),
    limit: int = Query(default=8, ge=1, le=50, description="Max books to return")
):
    """
    Retrieves top recommended peer books in a specific cluster using precomputed model rankings.
    """
    try:
        results = get_cluster_recommendations(cluster_id=cluster_id, limit=limit)
        return {"success": True, "cluster_id": cluster_id, "data": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ------------------------------------------------------------------
# Model 2 Endpoints: Apriori Association Rules
# ------------------------------------------------------------------
@app.post("/analytics/author-insights")
def author_insights(payload: AuthorInsightsRequest):
    """
    Analyzes an author's real MongoDB books and reader interactions against
    apriori_association_rules.pkl to generate database-backed writer insights.
    """
    try:
        results = analyze_author_insights(
            author_id=payload.author_id,
            books=[b.model_dump() for b in payload.books],
            transactions=[t.model_dump() for t in payload.transactions],
            genre=payload.genre,
            min_confidence=payload.min_confidence,
            min_lift=payload.min_lift,
            limit=payload.limit,
            rule_type=payload.rule_type,
        )
        return {"success": True, "data": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/analytics/association-rules")
def association_rules(
    genre: Optional[str] = Query(default=None, description="Filter rules by genre (e.g., 'Romance', 'Fantasy', 'Sci-Fi')"),
    min_confidence: float = Query(default=0.0, ge=0.0, le=1.0, description="Minimum confidence threshold"),
    min_lift: float = Query(default=1.0, ge=0.0, description="Minimum lift threshold"),
    limit: int = Query(default=15, ge=1, le=100, description="Maximum rules to return"),
    rule_type: str = Query(default="train", pattern="^(train|test)$", description="Rule set ('train' or 'test')")
):
    """
    Exposes the Apriori model: returns mined association rules and reader behavior patterns.
    """
    try:
        results = get_association_rules(
            genre=genre,
            min_confidence=min_confidence,
            min_lift=min_lift,
            limit=limit,
            rule_type=rule_type
        )
        return {"success": True, "data": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    # Pass the app object directly so uvicorn doesn't rely on string import path
    uvicorn.run(app, host="127.0.0.1", port=5001, log_level="info")
