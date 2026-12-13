/**
 * Shared client helper to retrieve authoritative book cluster_id and engagement_score
 * directly from recommendation_model.pkl via the Python ML microservice.
 */
async function fetchModelBookScores(bookIds = []) {
  const map = new Map();
  if (!Array.isArray(bookIds) || bookIds.length === 0) {
    return map;
  }

  try {
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';
    const response = await fetch(`${mlUrl}/recommendations/book-scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ book_ids: bookIds.map(String) }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined,
    });

    if (!response.ok) return map;
    const json = await response.json();
    if (json?.success && json?.scores) {
      for (const [id, info] of Object.entries(json.scores)) {
        map.set(String(id), info);
      }
    }
  } catch (err) {
    console.warn('[FreshInk] Could not reach ML service for book scores:', err.message);
  }

  return map;
}

module.exports = { fetchModelBookScores };
