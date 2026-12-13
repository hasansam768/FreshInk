const path = require('path');
const fs = require('fs');
const Book = require('../models/Book');
const Analytics = require('../models/Analytics');
const Interaction = require('../models/Interaction');
const { calculateEngagementScore, calculateDaysSincePublished } = require('../algorithms/scoring');
const { extractTextFromDocument, parseChaptersFromText } = require('../utils/documentParser');
const { fetchModelBookScores } = require('../utils/mlClient');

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

    // Attach latest engagement scores from recommendation_model.pkl and Analytics table
    const bookIds = books.map(b => b.book_id);
    const [analytics, interactions, modelScoresMap] = await Promise.all([
      Analytics.find({ book_id: { $in: bookIds } }).lean(),
      Interaction.find({ book_id: { $in: bookIds } })
        .sort({ last_interaction_at: -1, createdAt: -1 })
        .lean(),
      fetchModelBookScores(bookIds),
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

      const modelScore = modelScoresMap.get(String(book.book_id));

      return {
        ...book,
        days_since_published: days,
        engagement_score: modelScore
          ? modelScore.engagement_score
          : (stats ? stats.engagement_score : calculateEngagementScore(readsCount, likesCount, viewsCount, days)),
        cluster_id: modelScore ? modelScore.cluster_id : (stats ? stats.cluster_id : 0),
        cluster_name: modelScore ? modelScore.cluster_name : (stats ? stats.cluster_name : 'Cohort 1'),
        reads_count: readsCount,
        likes_count: likesCount,
        views_count: viewsCount,
        average_rating: avgRating,
        ratings_count: latestRatings.length,
        comments_count: live ? live.commentsCount : 0,
        chapter_count: book.chapter_count || (Array.isArray(book.chapters) ? book.chapters.length : 1),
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

    const [analytics, modelScoresMap] = await Promise.all([
      Analytics.findOne({ book_id: book.book_id }).lean(),
      fetchModelBookScores([book.book_id]),
    ]);
    const modelScore = modelScoresMap.get(String(book.book_id));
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
        engagement_score: modelScore
          ? modelScore.engagement_score
          : (analytics ? analytics.engagement_score : calculateEngagementScore(readsCount, likesCount, viewsCount, days)),
        cluster_id: modelScore ? modelScore.cluster_id : (analytics ? analytics.cluster_id : 0),
        cluster_name: modelScore ? modelScore.cluster_name : (analytics ? analytics.cluster_name : 'Cohort 1'),
        reads_count: readsCount,
        likes_count: likesCount,
        views_count: viewsCount,
        average_rating: averageRating,
        rating: averageRating,
        ratings_count: latestUserRatings.length,
        chapter_count: book.chapter_count || (Array.isArray(book.chapters) ? book.chapters.length : 1),
        comments,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Preview chapter extraction from an uploaded .pdf, .doc, or .docx document
exports.parseStoryDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a .pdf, .doc, or .docx story document.',
      });
    }

    const rawText = await extractTextFromDocument(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );
    const parsed = parseChaptersFromText(rawText);

    return res.json({
      success: true,
      data: {
        fileName: req.file.originalname,
        fileSize: req.file.size,
        chapterCount: parsed.chapterCount,
        chapterTitles: parsed.chapterTitles,
        totalWords: parsed.totalWords,
        chapters: parsed.chapters,
      },
    });
  } catch (error) {
    console.error('Document parsing error:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to parse document.',
    });
  }
};

// Create a new book (supports multipart/form-data with storyFile + coverFile, or JSON)
exports.createBook = async (req, res) => {
  try {
    const {
      book_id,
      title,
      author,
      author_id,
      genre,
      publish_date,
      cover_image,
      description,
      chapters,
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Story title is required.' });
    }

    // 1. Handle Cover Image (uploaded PNG/JPG or URL)
    let finalCoverImage = cover_image ? String(cover_image).trim() : '';
    const coverFile = req.files?.coverFile?.[0];
    if (coverFile) {
      const ext = path.extname(coverFile.originalname).toLowerCase();
      const allowedImgExts = ['.png', '.jpg', '.jpeg', '.webp'];
      if (!allowedImgExts.includes(ext)) {
        return res.status(400).json({
          success: false,
          message: 'Cover image must be a .png, .jpg, .jpeg, or .webp file.',
        });
      }
      const coversDir = path.join(__dirname, '..', 'uploads', 'covers');
      fs.mkdirSync(coversDir, { recursive: true });
      const safeName = `${Date.now()}_${coverFile.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      fs.writeFileSync(path.join(coversDir, safeName), coverFile.buffer);
      finalCoverImage = `/uploads/covers/${safeName}`;
    }

    if (!finalCoverImage) {
      finalCoverImage =
        'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=400&auto=format&fit=crop&q=80';
    }

    // 2. Handle Story Content (uploaded PDF/DOC/DOCX or submitted chapters array/JSON)
    let parsedChapters = [];
    let sourceFileName = '';
    const storyFile = req.files?.storyFile?.[0];

    if (storyFile) {
      sourceFileName = storyFile.originalname;
      const rawText = await extractTextFromDocument(
        storyFile.buffer,
        storyFile.originalname,
        storyFile.mimetype
      );
      const parsed = parseChaptersFromText(rawText);
      parsedChapters = parsed.chapters.map((ch) => ({
        chapter_number: ch.chapter_number,
        title: ch.title,
        content: ch.content,
      }));
    } else if (chapters) {
      let rawChapters = chapters;
      if (typeof chapters === 'string') {
        try {
          rawChapters = JSON.parse(chapters);
        } catch {
          return res.status(400).json({ success: false, message: 'Invalid chapters format.' });
        }
      }
      if (Array.isArray(rawChapters) && rawChapters.length > 0) {
        parsedChapters = rawChapters.map((ch, idx) => ({
          chapter_number: Number(ch.chapter_number) || idx + 1,
          title: (ch.title && String(ch.title).trim()) || `Chapter ${idx + 1}`,
          content: (ch.content && String(ch.content)) || '',
        }));
      }
    }

    if (parsedChapters.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a story document (.pdf, .doc, .docx) or provide chapter content.',
      });
    }

    let nextBookId = book_id ? String(book_id).trim() : '';
    if (!nextBookId) {
      const existingIds = await Book.find().select('book_id').lean();
      const maxNumericId = existingIds.reduce((max, b) => {
        const n = Number(b.book_id);
        return Number.isInteger(n) && n > max ? n : max;
      }, 0);
      nextBookId = String(maxNumericId + 1);
    }

    const firstContent = parsedChapters[0]?.content || '';
    const newBook = new Book({
      book_id: nextBookId,
      title: String(title).trim(),
      author: (author && String(author).trim()) || author_id || 'FreshInk Author',
      author_id: author_id || author || '',
      genre: genre || 'Fantasy',
      publish_date: publish_date || new Date(),
      cover_image: finalCoverImage,
      description: (description && String(description).trim()) || firstContent.slice(0, 180),
      chapters: parsedChapters,
      chapter_count: parsedChapters.length,
      source_file_name: sourceFileName,
    });

    await newBook.save();
    return res.status(201).json({
      success: true,
      data: newBook,
      chapterCount: parsedChapters.length,
      chapterTitles: parsedChapters.map((c) => c.title),
    });
  } catch (error) {
    console.error('Error creating book:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

