const Book = require('../models/Book');
const Interaction = require('../models/Interaction');
const Analytics = require('../models/Analytics');
const User = require('../models/User');
const KMeans = require('../algorithms/kmeans');
const { calculateEngagementScore, calculateDaysSincePublished } = require('../algorithms/scoring');

/**
 * Re-runs K-Means clustering and Fair Engagement Scoring across all books and interactions
 */
exports.computeClustersAndScores = async (req, res) => {
  try {
    const books = await Book.find().lean();
    if (books.length === 0) {
      return res.json({
        success: true,
        message: 'No books found to cluster. Please import or provide book data first.',
        data: [],
      });
    }

    // Aggregate interactions per book
    const aggregation = await Interaction.aggregate([
      {
        $group: {
          _id: '$book_id',
          total_views: { $sum: '$views_count' },
          total_reads: {
            $sum: { $cond: [{ $in: ['$interaction_type', ['read', 'like']] }, 1, 0] },
          },
          total_likes: {
            $sum: { $cond: [{ $eq: ['$interaction_type', 'like'] }, 1, 0] },
          },
          unique_users: { $addToSet: '$user_id' },
        },
      },
    ]);

    const statsMap = new Map(aggregation.map(a => [a._id, a]));

    // Build engagement profiles and feature vectors
    const datasetForKMeans = books.map(book => {
      const stats = statsMap.get(book.book_id) || {
        total_views: 0,
        total_reads: 0,
        total_likes: 0,
        unique_users: [],
      };

      const days = calculateDaysSincePublished(book.publish_date);
      const score = calculateEngagementScore(stats.total_reads, stats.total_likes, stats.total_views, days);

      // Behavior feature vector: [Reads / Days, Likes / Reads ratio, Views / Days, Fair Score]
      const readsPerDay = stats.total_reads / days;
      const likeReadRatio = stats.total_reads > 0 ? stats.total_likes / stats.total_reads : 0;
      const viewVelocity = stats.total_views / days;

      return {
        book_id: book.book_id,
        days_since_published: days,
        engagement_score: score,
        reads_count: stats.total_reads,
        likes_count: stats.total_likes,
        views_count: stats.total_views,
        vector: [readsPerDay, likeReadRatio, viewVelocity, score],
      };
    });

    // Run K-Means (k=3 or 4 based on book count)
    const k = Math.min(4, Math.max(2, Math.floor(books.length / 3)));
    const kmeans = new KMeans(k);
    const clusteredResults = kmeans.fit(datasetForKMeans);

    const clusterMap = new Map(clusteredResults.map(c => [c.book_id, c]));

    // Upsert into Analytics collection
    const bulkOps = datasetForKMeans.map(item => {
      const clusterInfo = clusterMap.get(item.book_id) || { cluster_id: 0, cluster_name: 'Cohort 1' };
      return {
        updateOne: {
          filter: { book_id: item.book_id },
          update: {
            $set: {
              book_id: item.book_id,
              cluster_id: clusterInfo.cluster_id,
              cluster_name: clusterInfo.cluster_name,
              engagement_score: item.engagement_score,
              reads_count: item.reads_count,
              likes_count: item.likes_count,
              views_count: item.views_count,
              days_since_published: item.days_since_published,
              calculated_at: new Date(),
            },
          },
          upsert: true,
        },
      };
    });

    if (bulkOps.length > 0) {
      await Analytics.bulkWrite(bulkOps);
    }

    res.json({
      success: true,
      message: `Successfully clustered ${books.length} books into ${k} clusters and recalculated fair scores.`,
      clustersCount: k,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get personalized recommendations for a reader based on K-Means cluster affinity
 */
exports.getPersonalizedRecommendations = async (req, res) => {
  try {
    const { user_id } = req.query;

    let targetClusterId = 0;

    if (user_id) {
      // Find books the user interacted with
      const userInteractions = await Interaction.find({ user_id }).sort({ last_interaction_at: -1 }).limit(10).lean();

      if (userInteractions.length > 0) {
        const bookIds = userInteractions.map(i => i.book_id);
        const bookAnalytics = await Analytics.find({ book_id: { $in: bookIds } }).lean();

        if (bookAnalytics.length > 0) {
          // Find most frequent cluster among interacted books
          const clusterCounts = {};
          bookAnalytics.forEach(a => {
            clusterCounts[a.cluster_id] = (clusterCounts[a.cluster_id] || 0) + 1;
          });
          const sortedClusters = Object.entries(clusterCounts).sort((a, b) => b[1] - a[1]);
          targetClusterId = Number(sortedClusters[0][0]);
        }
      }
    }

    // Fetch top books in that cluster ranked by time-normalized engagement score
    const topAnalytics = await Analytics.find({ cluster_id: targetClusterId })
      .sort({ engagement_score: -1 })
      .limit(10)
      .lean();

    const bookIds = topAnalytics.map(a => a.book_id);
    const books = await Book.find({ book_id: { $in: bookIds } }).lean();
    const booksMap = new Map(books.map(b => [b.book_id, b]));

    const recommendedBooks = topAnalytics
      .map(item => {
        const book = booksMap.get(item.book_id);
        if (!book) return null;
        return {
          ...book,
          cluster_id: item.cluster_id,
          cluster_name: item.cluster_name,
          engagement_score: item.engagement_score,
          reads_count: item.reads_count,
          likes_count: item.likes_count,
          views_count: item.views_count,
          days_since_published: item.days_since_published,
        };
      })
      .filter(Boolean);

    // Get available clusters for the UI tabs
    const allClusters = await Analytics.aggregate([
      {
        $group: {
          _id: '$cluster_id',
          cluster_name: { $first: '$cluster_name' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      success: true,
      activeClusterId: targetClusterId,
      clusters: allClusters.map(c => ({ id: c._id, name: c.cluster_name || `Cluster ${c._id + 1}`, count: c.count })),
      data: recommendedBooks,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get Fair Spotlight: Rising stories (time-normalized ranking)
 */
exports.getFairSpotlight = async (req, res) => {
  try {
    const { limit = 8 } = req.query;

    const topAnalytics = await Analytics.find()
      .sort({ engagement_score: -1 })
      .limit(Number(limit))
      .lean();

    const bookIds = topAnalytics.map(a => a.book_id);
    const books = await Book.find({ book_id: { $in: bookIds } }).lean();
    const booksMap = new Map(books.map(b => [b.book_id, b]));

    const spotlight = topAnalytics
      .map(item => {
        const book = booksMap.get(item.book_id);
        if (!book) return null;
        return {
          ...book,
          cluster_id: item.cluster_id,
          engagement_score: item.engagement_score,
          reads_count: item.reads_count,
          likes_count: item.likes_count,
          views_count: item.views_count,
          days_since_published: item.days_since_published,
        };
      })
      .filter(Boolean);

    res.json({
      success: true,
      data: spotlight,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get cluster recommendations for a specific book ("Readers also enjoyed")
 */
exports.getClusterRecommendations = async (req, res) => {
  try {
    const { book_id } = req.params;

    const bookStats = await Analytics.findOne({ book_id }).lean();
    const clusterId = bookStats ? bookStats.cluster_id : 0;

    const peers = await Analytics.find({ cluster_id: clusterId, book_id: { $ne: book_id } })
      .sort({ engagement_score: -1 })
      .limit(6)
      .lean();

    const bookIds = peers.map(p => p.book_id);
    const books = await Book.find({ book_id: { $in: bookIds } }).lean();
    const booksMap = new Map(books.map(b => [b.book_id, b]));

    const recommendations = peers
      .map(p => {
        const book = booksMap.get(p.book_id);
        if (!book) return null;
        return {
          ...book,
          engagement_score: p.engagement_score,
          likes_count: p.likes_count,
          views_count: p.views_count,
          cluster_id: p.cluster_id,
        };
      })
      .filter(Boolean);

    res.json({
      success: true,
      data: recommendations,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Direct ML Service Model Endpoint: Predict cluster for any book vector / genre
 */
exports.predictClusterWithModel = async (req, res) => {
  try {
    const { book_id, genre, user_interactions_vector } = req.body;
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';

    const response = await fetch(`${mlUrl}/recommendations/predict-cluster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ book_id, genre, user_interactions_vector }),
    });

    if (!response.ok) {
      throw new Error(`ML Service responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(502).json({
      success: false,
      message: `Failed to connect to ML Recommendation Service: ${error.message}`,
    });
  }
};

/**
 * Direct ML Service Model Endpoint: Get top peer recommendations from trained recommendation model
 */
exports.getModelRecommendations = async (req, res) => {
  try {
    const { cluster_id = 0, limit = 8 } = req.query;
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';

    const response = await fetch(`${mlUrl}/recommendations/cluster-peers?cluster_id=${cluster_id}&limit=${limit}`);

    if (!response.ok) {
      throw new Error(`ML Service responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(502).json({
      success: false,
      message: `Failed to connect to ML Recommendation Service: ${error.message}`,
    });
  }
};


