const Book = require('../models/Book');
const Analytics = require('../models/Analytics');
const Interaction = require('../models/Interaction');
const { calculateEngagementScore, calculateDaysSincePublished } = require('../algorithms/scoring');

// Get all books or search/filter
exports.getBooks = async (req, res) => {
  try {
    const { genre, search, author_id, user_id, limit = 20, page = 1 } = req.query;
    const query = {};

    const ownerFilter = author_id || user_id;
    if (ownerFilter) {
      query.author_id = ownerFilter;
    }

    if (genre && genre !== 'All') {
      query.genre = new RegExp(genre, 'i');
    }

    if (search) {
      query.$or = [
        { title: new RegExp(search, 'i') },
        { author: new RegExp(search, 'i') },
      ];
    }

    const books = await Book.find(query)
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    const total = await Book.countDocuments(query);

    // Attach latest engagement scores from Analytics table if available
    const bookIds = books.map(b => b.book_id);
    const [analytics, interactions] = await Promise.all([
      Analytics.find({ book_id: { $in: bookIds } }).lean(),
      Interaction.find({ book_id: { $in: bookIds } })
        .sort({ last_interaction_at: -1, createdAt: -1 })
        .lean(),
    ]);

    const analyticsMap = new Map(analytics.map(a => [a.book_id, a]));

    // Aggregate per-book ratings, comments, and live distinct stats from event log
    const bookStatsMap = new Map();
    for (const bId of bookIds) {
      bookStatsMap.set(bId, {
        userMap: new Map(),
        commentsCount: 0,
        viewEvents: 0,
      });
    }

    for (const inter of interactions) {
      const entry = bookStatsMap.get(inter.book_id);
      if (!entry) continue;
      if (inter.comment && typeof inter.comment === 'string' && inter.comment.trim() !== '') {
        entry.commentsCount += 1;
      }
      if (inter.interaction_type === 'view') {
        entry.viewEvents += inter.views_count || 1;
      }
      if (!entry.userMap.has(inter.user_id)) {
        entry.userMap.set(inter.user_id, []);
      }
      entry.userMap.get(inter.user_id).push(inter);
    }

    const enrichedBooks = books.map(book => {
      const stats = analyticsMap.get(book.book_id);
      const live = bookStatsMap.get(book.book_id);
      const days = calculateDaysSincePublished(book.publish_date);

      let distinctLikes = 0;
      let distinctReaders = 0;
      const latestRatings = [];

      if (live) {
        for (const events of live.userMap.values()) {
          const likeEvt = events.find(e => e.interaction_type === 'like' || e.interaction_type === 'unlike');
          if (likeEvt && likeEvt.interaction_type === 'like') distinctLikes++;
          const ratingEvt = events.find(e => e.rating !== null && e.rating !== undefined && !isNaN(e.rating));
          if (ratingEvt) latestRatings.push(Number(ratingEvt.rating));
          if (events.some(e => ['read', 'like', 'rate'].includes(e.interaction_type))) distinctReaders++;
        }
      }

      const avgRating = latestRatings.length > 0
        ? Number((latestRatings.reduce((s, r) => s + r, 0) / latestRatings.length).toFixed(1))
        : 0;

      const readsCount = Math.max(distinctReaders, stats ? stats.reads_count : 0);
      const likesCount = Math.max(distinctLikes, stats ? stats.likes_count : 0);
      const viewsCount = Math.max(live ? live.viewEvents : 0, stats ? stats.views_count : 0);

      return {
        ...book,
        days_since_published: days,
        engagement_score: stats ? stats.engagement_score : calculateEngagementScore(readsCount, likesCount, viewsCount, days),
        cluster_id: stats ? stats.cluster_id : 0,
        cluster_name: stats ? stats.cluster_name : 'Cohort 1',
        reads_count: readsCount,
        likes_count: likesCount,
        views_count: viewsCount,
        average_rating: avgRating,
        ratings_count: latestRatings.length,
        comments_count: live ? live.commentsCount : 0,
      };
    });

    res.json({
      success: true,
      total,
      page: Number(page),
      data: enrichedBooks,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single book details
exports.getBookById = async (req, res) => {
  try {
    const { id } = req.params;
    const book = await Book.findOne({ $or: [{ book_id: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }] }).lean();

    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    const analytics = await Analytics.findOne({ book_id: book.book_id }).lean();
    const days = calculateDaysSincePublished(book.publish_date);

    // Fetch comments and interaction stats from event log
    const interactions = await Interaction.find({ book_id: book.book_id })
      .sort({ last_interaction_at: -1, createdAt: -1 })
      .lean();

    // Group events per user to evaluate latest state per user
    const userEventMap = new Map();
    for (const item of interactions) {
      if (!userEventMap.has(item.user_id)) {
        userEventMap.set(item.user_id, []);
      }
      userEventMap.get(item.user_id).push(item);
    }

    let distinctLikes = 0;
    let distinctReaders = 0;
    const latestUserRatings = [];
    const userLatestRatingMap = new Map();

    for (const [userId, events] of userEventMap.entries()) {
      // Current like state: find the most recent 'like' or 'unlike' event
      const latestLikeEvent = events.find(e => e.interaction_type === 'like' || e.interaction_type === 'unlike');
      if (latestLikeEvent && latestLikeEvent.interaction_type === 'like') {
        distinctLikes++;
      }

      // Latest rating per user
      const latestRatingDoc = events.find(e => e.rating !== null && e.rating !== undefined && !isNaN(e.rating));
      if (latestRatingDoc) {
        latestUserRatings.push(latestRatingDoc.rating);
        userLatestRatingMap.set(userId, latestRatingDoc.rating);
      }

      // Distinct readers: check if user has performed read, like, or rate
      const hasRead = events.some(e => ['read', 'like', 'rate'].includes(e.interaction_type));
      if (hasRead) {
        distinctReaders++;
      }
    }

    // Comments list (sorted newest first), attaching user's latest rating if comment row didn't have one
    const comments = interactions
      .filter(i => i.comment && typeof i.comment === 'string' && i.comment.trim() !== '')
      .map(i => ({
        id: i._id,
        user_id: i.user_id,
        author: i.user_id,
        avatar: (i.user_id || 'U').charAt(0).toUpperCase(),
        comment: i.comment,
        text: i.comment,
        rating: i.rating || userLatestRatingMap.get(i.user_id) || null,
        date: i.last_interaction_at || i.createdAt,
        time: (i.last_interaction_at || i.createdAt) ? new Date(i.last_interaction_at || i.createdAt).toLocaleDateString() : 'Recently',
        replies: [],
      }));

    // Views: sum all view events (or fallback to analytics)
    const liveViews = interactions
      .filter(i => i.interaction_type === 'view')
      .reduce((sum, i) => sum + (i.views_count || 1), 0);

    const readsCount = distinctReaders || (analytics ? analytics.reads_count : 0);
    const likesCount = distinctLikes || (analytics ? analytics.likes_count : 0);
    const viewsCount = Math.max(liveViews, analytics ? analytics.views_count : 0);

    // Compute average rating across distinct users using their latest rating
    const averageRating = latestUserRatings.length > 0
      ? Number((latestUserRatings.reduce((sum, r) => sum + r, 0) / latestUserRatings.length).toFixed(1))
      : (book.rating || 0);

    const firstChapter = book.chapters && book.chapters.length > 0 ? book.chapters[0] : null;
    const chapter_title = firstChapter?.title || 'Chapter 1';
    const chapter_content = firstChapter?.content || book.description || 'Chapter text begins here...';

    res.json({
      success: true,
      data: {
        ...book,
        chapter_title,
        chapter_content,
        days_since_published: days,
        engagement_score: calculateEngagementScore(readsCount, likesCount, viewsCount, days),
        cluster_id: analytics ? analytics.cluster_id : 0,
        cluster_name: analytics ? analytics.cluster_name : 'Cohort 1',
        reads_count: readsCount,
        likes_count: likesCount,
        views_count: viewsCount,
        average_rating: averageRating,
        rating: averageRating,
        ratings_count: latestUserRatings.length,
        comments,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create a new book
exports.createBook = async (req, res) => {
  try {
    const { book_id, title, author, author_id, genre, publish_date, cover_image, description, chapters } = req.body;

    const newBook = new Book({
      book_id: book_id || `book_${Date.now()}`,
      title,
      author,
      author_id: author_id || author || '',
      genre,
      publish_date: publish_date || new Date(),
      cover_image,
      description,
      chapters: chapters || [
        {
          chapter_number: 1,
          title: 'Chapter 1',
          content: 'The first chapter begins here...',
        },
      ],
    });

    await newBook.save();
    res.status(201).json({ success: true, data: newBook });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

