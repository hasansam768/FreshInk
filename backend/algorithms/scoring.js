/**
 * FreshInk Time-Normalized Engagement Scoring
 * 
 * Score = (w_r * R + w_l * L + w_v * V) / (days since published)
 * Weights:
 *   w_v = 0.2 (Views)
 *   w_r = 1.0 (Reads)
 *   w_l = 2.0 (Likes / Votes)
 */

const WEIGHTS = {
  VIEWS: 0.2,
  READS: 1.0,
  LIKES: 2.0,
};

function calculateDaysSincePublished(publishDate) {
  if (!publishDate) return 1;
  const pub = new Date(publishDate);
  const now = new Date();
  const diffTime = Math.abs(now - pub);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays); // prevent division by zero
}

function calculateEngagementScore(reads, likes, views, daysSincePublished) {
  const R = Number(reads) || 0;
  const L = Number(likes) || 0;
  const V = Number(views) || 0;
  const days = Math.max(1, Number(daysSincePublished) || 1);

  const weightedSum = (WEIGHTS.READS * R) + (WEIGHTS.LIKES * L) + (WEIGHTS.VIEWS * V);
  const rawScore = weightedSum / days;
  
  // Return rounded to 4 decimal places for precision display
  return Number(rawScore.toFixed(4));
}

module.exports = {
  WEIGHTS,
  calculateDaysSincePublished,
  calculateEngagementScore,
};

