const Book = require('../models/Book');
const Interaction = require('../models/Interaction');
const Analytics = require('../models/Analytics');
const User = require('../models/User');
const { calculateEngagementScore } = require('../algorithms/scoring');
const { fetchModelBookScores } = require('../utils/mlClient');

/**
 * Helper: Build real reader transaction itemsets from MongoDB for a set of books.
 * Maps MongoDB user + interaction events to the exact Apriori vocabulary:
 * Genre, YoungAdultReader (age <= 25) / AdultReader (age > 25), view, read, like, HighRating (rating >= 8).
 */
async function buildMongoAuthorContext(author_id) {
  const bookFilter = author_id ? { author_id } : {};
  const scopedBooks = await Book.find(bookFilter)
    .select('book_id title genre chapters author_id')
    .lean();

  const scopedBookIds = scopedBooks.map(b => String(b.book_id));
  const bookMap = new Map(scopedBooks.map(b => [String(b.book_id), b]));

  const interactions =
    scopedBookIds.length > 0 || !author_id
      ? await Interaction.find(author_id ? { book_id: { $in: scopedBookIds } } : {})
          .sort({ last_interaction_at: -1, createdAt: -1 })
          .lean()
      : [];

  const readerIds = Array.from(new Set(interactions.map(i => i.user_id).filter(Boolean)));
  const users = readerIds.length > 0 ? await User.find({ user_id: { $in: readerIds } }).lean() : [];
  const userMap = new Map(users.map(u => [u.user_id, u]));

  // Deduplicate event log per (user_id, book_id) to compute accurate latest state per reader session
  const pairMap = new Map();
  for (const item of interactions) {
    const key = `${item.user_id}::${item.book_id}`;
    if (!pairMap.has(key)) pairMap.set(key, []);
    pairMap.get(key).push(item);
  }

  const transactions = [];
  for (const [key, events] of pairMap.entries()) {
    const [userId, bookId] = key.split('::');
    const book = bookMap.get(String(bookId));
    const user = userMap.get(userId);
    if (!book) continue;

    const items = [];
    if (book.genre) items.push(book.genre);

    if (user && typeof user.age === 'number') {
      items.push(user.age <= 25 ? 'YoungAdultReader' : 'AdultReader');
    }

    const hasView = events.some(e => e.interaction_type === 'view');
    const hasRead = events.some(e => ['read', 'like', 'rate'].includes(e.interaction_type));
    const likeEvt = events.find(e => e.interaction_type === 'like' || e.interaction_type === 'unlike');
    const hasLike = Boolean(likeEvt && likeEvt.interaction_type === 'like');
    const ratingEvt = events.find(e => e.rating !== null && e.rating !== undefined && !isNaN(e.rating));
    const hasHighRating = Boolean(ratingEvt && Number(ratingEvt.rating) >= 8);

    if (hasView) items.push('view');
    if (hasRead) items.push('read');
    if (hasLike) items.push('like');
    if (hasHighRating) items.push('HighRating');

    transactions.push({
      user_id: userId,
      book_id: String(bookId),
      items,
    });
  }

  return {
    scopedBooks,
    scopedBookIds,
    interactions,
    pairMap,
    transactions,
  };
}

/**
 * Get Writer Analytics Dashboard data (Author-scoped + Apriori ML Model)
 */
exports.getWriterAnalytics = async (req, res) => {
  try {
    const { author_id } = req.query;

    const { scopedBooks, scopedBookIds, interactions: allInteractions, pairMap, transactions } =
      await buildMongoAuthorContext(author_id);
    const totalBooksCount = scopedBooks.length;

    const analyticsList =
      scopedBookIds.length > 0 || !author_id
        ? await Analytics.find(author_id ? { book_id: { $in: scopedBookIds } } : {}).lean()
        : [];

    // 1. Aggregate exact metrics from MongoDB event log
    let totalViews = 0;
    let totalComments = 0;
    for (const item of allInteractions) {
      if (item.interaction_type === 'view') {
        totalViews += item.views_count || 1;
      }
      if (item.comment && typeof item.comment === 'string' && item.comment.trim() !== '') {
        totalComments += 1;
      }
    }

    let totalLikes = 0;
    let totalReads = 0;
    const allLatestRatings = [];

    for (const events of pairMap.values()) {
      const likeEvt = events.find(e => e.interaction_type === 'like' || e.interaction_type === 'unlike');
      if (likeEvt && likeEvt.interaction_type === 'like') totalLikes++;
      if (events.some(e => ['read', 'like', 'rate'].includes(e.interaction_type))) totalReads++;
      const ratingEvt = events.find(e => e.rating !== null && e.rating !== undefined && !isNaN(e.rating));
      if (ratingEvt) allLatestRatings.push(Number(ratingEvt.rating));
    }

    const analyticsViews = analyticsList.reduce((acc, a) => acc + (a.views_count || 0), 0);
    const analyticsReads = analyticsList.reduce((acc, a) => acc + (a.reads_count || 0), 0);
    const analyticsLikes = analyticsList.reduce((acc, a) => acc + (a.likes_count || 0), 0);

    const effectiveViews = Math.max(totalViews, analyticsViews);
    const effectiveReads = Math.max(totalReads, analyticsReads);
    const effectiveLikes = Math.max(totalLikes, analyticsLikes);
    const avgRating = allLatestRatings.length > 0
      ? Number((allLatestRatings.reduce((s, r) => s + r, 0) / allLatestRatings.length).toFixed(1))
      : 0;

    // 2. Average Normalized Engagement Score from recommendation_model.pkl across scoped books
    const modelScoresMap = await fetchModelBookScores(scopedBookIds);
    const modelScores = scopedBookIds
      .map(id => modelScoresMap.get(String(id))?.engagement_score)
      .filter(v => v !== undefined && v !== null);

    let avgNormalizedScore = 0;
    if (modelScores.length > 0) {
      const sum = modelScores.reduce((acc, val) => acc + Number(val), 0);
      avgNormalizedScore = Number((sum / modelScores.length).toFixed(4));
    } else if (analyticsList.length > 0) {
      const sum = analyticsList.reduce((acc, curr) => acc + (curr.engagement_score || 0), 0);
      avgNormalizedScore = Number((sum / analyticsList.length).toFixed(4));
    } else if (totalBooksCount > 0) {
      avgNormalizedScore = calculateEngagementScore(effectiveReads, effectiveLikes, effectiveViews, 30);
    }

    // 3. Analyze author's MongoDB data against trained apriori_association_rules.pkl
    let behaviorPatterns = [];
    let minedRules = [];
    let actionableInsights = [];
    let databaseSummary = null;
    let modelSource = 'apriori_unavailable';

    try {
      const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';
      const mlResponse = await fetch(`${mlUrl}/analytics/author-insights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_id: author_id || null,
          books: scopedBooks.map(b => ({
            book_id: String(b.book_id),
            title: b.title || '',
            genre: b.genre || '',
          })),
          transactions,
          limit: 15,
          rule_type: 'train',
        }),
        signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined,
      });

      if (mlResponse.ok) {
        const mlData = await mlResponse.json();
        if (mlData.success && mlData.data) {
          behaviorPatterns = mlData.data.behavior_patterns || [];
          minedRules = mlData.data.rules || [];
          actionableInsights = mlData.data.actionable_insights || [];
          databaseSummary = mlData.data.database_summary || null;
          modelSource = 'apriori_association_rules.pkl';
        }
      }
    } catch (mlErr) {
      console.warn('[FreshInk] Apriori ML service unavailable:', mlErr.message);
    }

    // 4. Chapter depth across scoped books
    const maxChapters = scopedBooks.length > 0
      ? Math.max(1, ...scopedBooks.map(b => (Array.isArray(b.chapters) ? b.chapters.length : 1)))
      : 0;
    const dropOffRates = Array.from({ length: maxChapters }, (_, idx) => {
      const chapterNum = idx + 1;
      const booksHavingChapter = scopedBooks.filter(
        b => (Array.isArray(b.chapters) ? b.chapters.length : 1) >= chapterNum
      ).length;
      const pct = scopedBooks.length > 0
        ? Math.round((booksHavingChapter / scopedBooks.length) * 100)
        : 0;
      return {
        chapter: `Chapter ${chapterNum}`,
        retention: pct,
        booksCount: booksHavingChapter,
      };
    });

    // 5. Engagement Trends Over Time built from real DB interactions grouped by date
    const dateBuckets = new Map();
    for (const item of allInteractions) {
      const dt = item.last_interaction_at || item.createdAt;
      if (!dt) continue;
      const dayKey = new Date(dt).toISOString().slice(0, 10);
      if (!dateBuckets.has(dayKey)) {
        dateBuckets.set(dayKey, { label: dayKey, views: 0, reads: 0, likes: 0 });
      }
      const b = dateBuckets.get(dayKey);
      if (item.interaction_type === 'view') b.views += item.views_count || 1;
      if (item.interaction_type === 'read') b.reads += 1;
      if (item.interaction_type === 'like') b.likes += 1;
    }

    let trendData = Array.from(dateBuckets.values()).sort((a, b) => a.label.localeCompare(b.label));
    if (trendData.length < 2 && analyticsList.length > 0) {
      const titleMap = new Map(scopedBooks.map(b => [b.book_id, b.title]));
      trendData = [...analyticsList]
        .sort((a, b) => b.days_since_published - a.days_since_published)
        .map(a => ({
          label: titleMap.get(a.book_id) || a.book_id,
          views: a.views_count || 0,
          reads: a.reads_count || 0,
          likes: a.likes_count || 0,
        }));
    }

    res.json({
      success: true,
      modelSource,
      metrics: {
        totalBooks: totalBooksCount,
        totalReads: effectiveReads,
        totalLikes: effectiveLikes,
        totalViews: effectiveViews,
        totalComments,
        avgRating,
        ratingsCount: allLatestRatings.length,
        normalizedEngagementScore: avgNormalizedScore,
      },
      databaseSummary,
      behaviorPatterns,
      actionableInsights,
      dropOffRates,
      trendData,
      minedRules,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get all real reader comments from MongoDB interactions joined with book titles
 */
exports.getAllComments = async (req, res) => {
  try {
    const { book_id, author_id } = req.query;

    const bookFilter = author_id ? { author_id } : {};
    const books = await Book.find(bookFilter).select('book_id title author author_id genre cover_image').lean();
    const bookMap = new Map(books.map(b => [b.book_id, b]));
    const allowedBookIds = books.map(b => b.book_id);

    const filter = {
      comment: { $exists: true, $nin: ['', null] },
    };

    if (book_id && book_id !== 'all') {
      if (author_id && !bookMap.has(book_id)) {
        return res.json({ success: true, count: 0, data: [] });
      }
      filter.book_id = book_id;
    } else if (author_id) {
      filter.book_id = { $in: allowedBookIds };
    }

    const commentDocs = await Interaction.find(filter)
      .sort({ last_interaction_at: -1, createdAt: -1 })
      .lean();

    const formatted = commentDocs
      .filter(c => c.comment && c.comment.trim() !== '')
      .map(c => {
        const book = bookMap.get(c.book_id);
        return {
          id: c._id,
          user_id: c.user_id,
          book_id: c.book_id,
          book_title: book?.title || c.book_id,
          book_genre: book?.genre || '',
          book_cover: book?.cover_image || '',
          comment: c.comment,
          rating: c.rating || null,
          interaction_type: c.interaction_type,
          created_at: c.last_interaction_at || c.createdAt,
        };
      });

    res.json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Direct ML Service Endpoint: Analyze author's MongoDB records using trained Apriori model
 */
exports.getMinedAssociationRules = async (req, res) => {
  try {
    const { author_id, genre, min_confidence, min_lift, limit, rule_type } = req.query;
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:5001';

    const { scopedBooks, transactions } = await buildMongoAuthorContext(author_id);

    const response = await fetch(`${mlUrl}/analytics/author-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author_id: author_id || null,
        books: scopedBooks.map(b => ({
          book_id: String(b.book_id),
          title: b.title || '',
          genre: b.genre || '',
        })),
        transactions,
        genre: genre || null,
        min_confidence: min_confidence ? Number(min_confidence) : 0.0,
        min_lift: min_lift ? Number(min_lift) : 1.0,
        limit: limit ? Number(limit) : 20,
        rule_type: rule_type || 'train',
      }),
    });

    if (!response.ok) {
      throw new Error(`ML Service responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(502).json({
      success: false,
      message: `Failed to connect to ML Apriori Service: ${error.message}`,
    });
  }
};
