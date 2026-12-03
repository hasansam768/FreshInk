const Interaction = require('../models/Interaction');

// Record Interaction (Appends a new document for every user action into event log)
exports.recordInteraction = async (req, res) => {
  try {
    const { user_id, book_id, interaction_type, rating, comment } = req.body;

    // Validate required fields
    if (!user_id || typeof user_id !== 'string' || !user_id.trim()) {
      return res.status(400).json({ success: false, message: 'user_id is required' });
    }
    if (!book_id || typeof book_id !== 'string' || !book_id.trim()) {
      return res.status(400).json({ success: false, message: 'book_id is required' });
    }

    // Validate rating (if provided)
    let parsedRating = null;
    if (rating !== undefined && rating !== null && rating !== '') {
      const numRating = Number(rating);
      if (isNaN(numRating) || numRating < 1 || numRating > 10) {
        return res.status(400).json({
          success: false,
          message: 'rating must be a number between 1 and 10',
        });
      }
      parsedRating = numRating;
    }

    // Determine type
    const validTypes = ['view', 'read', 'like', 'unlike', 'rate', 'comment'];
    let type = interaction_type;
    if (!type || !validTypes.includes(type)) {
      if (parsedRating !== null) {
        type = 'rate';
      } else if (comment && String(comment).trim()) {
        type = 'comment';
      } else {
        type = 'view';
      }
    }

    // Create a new event log document (append-only)
    const newDoc = await Interaction.create({
      user_id: user_id.trim(),
      book_id: book_id.trim(),
      interaction_type: type,
      rating: parsedRating,
      comment: comment ? String(comment).trim() : '',
      views_count: 1,
      last_interaction_at: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: 'Interaction logged successfully',
      data: newDoc,
    });
  } catch (error) {
    console.error('Error in recordInteraction:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get the user's latest interaction state for a book
exports.getUserBookInteraction = async (req, res) => {
  try {
    const { user_id, book_id } = req.params;

    if (!user_id || !book_id) {
      return res.status(400).json({ success: false, message: 'user_id and book_id are required' });
    }

    // Fetch all interaction events for this user and book, sorted by last_interaction_at desc
    const interactions = await Interaction.find({ user_id, book_id })
      .sort({ last_interaction_at: -1, createdAt: -1 })
      .lean();

    if (!interactions || interactions.length === 0) {
      return res.json({
        success: true,
        data: null,
      });
    }

    // Latest rating (first document with non-null rating)
    const ratingDoc = interactions.find(
      i => i.rating !== null && i.rating !== undefined && !isNaN(i.rating)
    );
    const latestRating = ratingDoc ? ratingDoc.rating : null;

    // Current like state (most recent like or unlike event)
    const likeDoc = interactions.find(
      i => i.interaction_type === 'like' || i.interaction_type === 'unlike'
    );
    const isLiked = likeDoc ? likeDoc.interaction_type === 'like' : false;

    // Latest comment
    const commentDoc = interactions.find(
      i => i.comment && typeof i.comment === 'string' && i.comment.trim() !== ''
    );
    const latestComment = commentDoc ? commentDoc.comment : '';

    const mostRecent = interactions[0];

    return res.json({
      success: true,
      data: {
        _id: mostRecent._id,
        user_id,
        book_id,
        rating: latestRating,
        liked: isLiked,
        interaction_type: isLiked ? 'like' : mostRecent.interaction_type,
        comment: latestComment,
        last_interaction_at: mostRecent.last_interaction_at,
        createdAt: mostRecent.createdAt,
      },
    });
  } catch (error) {
    console.error('Error in getUserBookInteraction:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get all interactions for a user
exports.getUserInteractions = async (req, res) => {
  try {
    const { user_id } = req.params;
    if (!user_id) {
      return res.status(400).json({ success: false, message: 'user_id is required' });
    }
    const interactions = await Interaction.find({ user_id })
      .sort({ last_interaction_at: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, count: interactions.length, data: interactions });
  } catch (error) {
    console.error('Error in getUserInteractions:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

