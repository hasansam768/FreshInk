const Book = require('../models/Book');
const Interaction = require('../models/Interaction');
const Analytics = require('../models/Analytics');
const User = require('../models/User');
const KMeans = require('../algorithms/kmeans');
const { calculateEngagementScore, calculateDaysSincePublished } = require('../algorithms/scoring');
const { fetchModelBookScores } = require('../utils/mlClient');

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
 * Get personalized top-5 recommendations for a reader using trained recommendation_model.pkl
 */
exports.getPersonalizedRecommendations = async (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id || !String(user_id).trim()) {
      return res.status(400).json({
        success: false,
        message: 'user_id query parameter is required for personalized recommendations.',
      });
    }

    const cleanUserId = String(user_id).trim();
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 5));

    // 1. Read user's preferred_genre, interacted book_ids & catalog books from MongoDB
    const [userDoc, interactedBookIds, catalogBooks] = await Promise.all([
      User.findOne({ user_id: cleanUserId }).select('preferred_genre').lean(),
      Interaction.distinct('book_id', { user_id: cleanUserId }),
      Book.find().select('book_id genre').lean(),
    ]);

    const preferredGenre = userDoc?.preferred_genre || '';
    const availableBookIds = catalogBooks.map(b => b.book_id);
    const bookGenres = Object.fromEntries(
      catalogBooks.map(b => [String(b.book_id), b.genre || ''])
    );

    if (availableBookIds.length === 0) {
      return res.json({
        success: true,
        modelSource: 'recommendation_model.pkl',
        user_id: cleanUserId,
        preferredGenre,
        interactedBookIds,
        userClusters: [],
        activeClusterId: 0,
        clusters: [],
        data: [],
      });
    }

    // 2. Call Python ML Service (/recommendations/personalized)
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';
    let mlJson;
    try {
      const mlResponse = await fetch(`${mlUrl}/recommendations/personalized`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: cleanUserId,
          interacted_book_ids: interactedBookIds,
          available_book_ids: availableBookIds,
          preferred_genre: preferredGenre,
          book_genres: bookGenres,
          limit,
        }),
        signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined,
      });

      if (!mlResponse.ok) {
        const errBody = await mlResponse.text();
        return res.status(502).json({
          success: false,
          message: `ML service returned HTTP ${mlResponse.status}: ${errBody || 'Unable to compute recommendations'}`,
        });
      }

      mlJson = await mlResponse.json();
      if (!mlJson?.success || !mlJson?.data) {
        return res.status(502).json({
          success: false,
          message: mlJson?.detail || mlJson?.message || 'ML service returned an invalid recommendation response.',
        });
      }
    } catch (mlErr) {
      return res.status(502).json({
        success: false,
        message: `Recommendation ML service is unavailable (${mlErr.message}).`,
      });
    }

    const mlResult = mlJson.data;
    const mlRecs = Array.isArray(mlResult.recommendations) ? mlResult.recommendations : [];
    const orderedIds = mlRecs.map(r => String(r.book_id));

    // 3. Fetch MongoDB book details and preserve the exact model order
    const [books, analyticsDocs] = await Promise.all([
      orderedIds.length > 0 ? Book.find({ book_id: { $in: orderedIds } }).lean() : Promise.resolve([]),
      orderedIds.length > 0 ? Analytics.find({ book_id: { $in: orderedIds } }).lean() : Promise.resolve([]),
    ]);

    const booksMap = new Map(books.map(b => [String(b.book_id), b]));
    const analyticsMap = new Map(analyticsDocs.map(a => [String(a.book_id), a]));

    const orderedBooks = mlRecs
      .map(rec => {
        const book = booksMap.get(String(rec.book_id));
        if (!book) return null;
        const dbStats = analyticsMap.get(String(rec.book_id));
        return {
          ...book,
          rank: rec.rank,
          cluster_id: rec.cluster_id,
          cluster_name: rec.cluster_name,
          engagement_score: rec.engagement_score,
          genre_match: Boolean(rec.genre_match),
          matched_via: rec.matched_via,
          reads_count: dbStats ? dbStats.reads_count : 0,
          likes_count: dbStats ? dbStats.likes_count : 0,
          views_count: dbStats ? dbStats.views_count : 0,
          days_since_published: calculateDaysSincePublished(book.publish_date),
        };
      })
      .filter(Boolean);

    const userClusters = Array.isArray(mlResult.user_clusters) ? mlResult.user_clusters : [];
    const primaryCluster = userClusters.length > 0 ? userClusters[0] : (orderedBooks[0]?.cluster_id ?? 0);

    return res.json({
      success: true,
      modelSource: 'recommendation_model.pkl',
      user_id: cleanUserId,
      preferredGenre,
      interactedBookIds,
      userClusters,
      activeClusterId: primaryCluster,
      clusters: userClusters.map(cid => ({
        id: cid,
        name: `Cluster ${cid + 1}`,
      })),
      data: orderedBooks,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get Fair Spotlight: Rising stories ranked by recommendation_model.pkl engagement_score
 */
exports.getFairSpotlight = async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 8;

    const [books, analyticsDocs] = await Promise.all([
      Book.find().lean(),
      Analytics.find().lean(),
    ]);

    const bookIds = books.map(b => b.book_id);
    const modelScoresMap = await fetchModelBookScores(bookIds);
    const analyticsMap = new Map(analyticsDocs.map(a => [String(a.book_id), a]));

    const spotlight = books
      .map(book => {
        const stats = analyticsMap.get(String(book.book_id));
        const modelScore = modelScoresMap.get(String(book.book_id));
        const days = calculateDaysSincePublished(book.publish_date);
        return {
          ...book,
          cluster_id: modelScore ? modelScore.cluster_id : (stats ? stats.cluster_id : 0),
          cluster_name: modelScore ? modelScore.cluster_name : (stats ? stats.cluster_name : 'Cohort 1'),
          engagement_score: modelScore
            ? modelScore.engagement_score
            : (stats ? stats.engagement_score : 0),
          reads_count: stats ? stats.reads_count : 0,
          likes_count: stats ? stats.likes_count : 0,
          views_count: stats ? stats.views_count : 0,
          days_since_published: days,
        };
      })
      .sort((a, b) => (b.engagement_score || 0) - (a.engagement_score || 0))
      .slice(0, limit);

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

    const [books, analyticsDocs] = await Promise.all([
      Book.find().lean(),
      Analytics.find().lean(),
    ]);

    const bookIds = books.map(b => b.book_id);
    const modelScoresMap = await fetchModelBookScores(bookIds);
    const analyticsMap = new Map(analyticsDocs.map(a => [String(a.book_id), a]));

    const targetModel = modelScoresMap.get(String(book_id));
    const targetAnalytics = analyticsMap.get(String(book_id));
    const clusterId = targetModel ? targetModel.cluster_id : (targetAnalytics ? targetAnalytics.cluster_id : 0);

    const recommendations = books
      .filter(b => String(b.book_id) !== String(book_id))
      .map(book => {
        const modelScore = modelScoresMap.get(String(book.book_id));
        const stats = analyticsMap.get(String(book.book_id));
        const cid = modelScore ? modelScore.cluster_id : (stats ? stats.cluster_id : 0);
        return {
          ...book,
          cluster_id: cid,
          cluster_name: modelScore ? modelScore.cluster_name : (stats ? stats.cluster_name : 'Cohort 1'),
          engagement_score: modelScore ? modelScore.engagement_score : (stats ? stats.engagement_score : 0),
          likes_count: stats ? stats.likes_count : 0,
          views_count: stats ? stats.views_count : 0,
        };
      })
      .filter(b => b.cluster_id === clusterId)
      .sort((a, b) => (b.engagement_score || 0) - (a.engagement_score || 0))
      .slice(0, 6);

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


