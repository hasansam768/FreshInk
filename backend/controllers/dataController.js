const fs = require('fs');
const csv = require('csv-parser');
const User = require('../models/User');
const Book = require('../models/Book');
const Interaction = require('../models/Interaction');
const Analytics = require('../models/Analytics');
const recommendationController = require('./recommendationController');

/**
 * Import Users from JSON or parsed CSV
 */
exports.importUsers = async (req, res) => {
  try {
    const { users } = req.body;
    if (!users || !Array.isArray(users)) {
      return res.status(400).json({ success: false, message: 'Invalid payload: "users" array required.' });
    }

    const operations = users.map(u => ({
      updateOne: {
        filter: { user_id: String(u.user_id) },
        update: {
          $set: {
            user_id: String(u.user_id),
            age: Number(u.age) || 25,
            reading_frequency: u.reading_frequency === 'daily' ? 'daily' : 'weekly',
            preferred_genre: u.preferred_genre || 'Fantasy',
          },
        },
        upsert: true,
      },
    }));

    const result = await User.bulkWrite(operations);
    res.json({
      success: true,
      message: `Processed ${users.length} users successfully.`,
      result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Import Books from JSON or parsed CSV
 */
exports.importBooks = async (req, res) => {
  try {
    const { books } = req.body;
    if (!books || !Array.isArray(books)) {
      return res.status(400).json({ success: false, message: 'Invalid payload: "books" array required.' });
    }

    const operations = books.map(b => ({
      updateOne: {
        filter: { book_id: String(b.book_id) },
        update: {
          $set: {
            book_id: String(b.book_id),
            title: b.title || 'Untitled',
            author: b.author || 'Unknown',
            author_id: b.author_id || b.author || '',
            genre: b.genre || 'General',
            publish_date: b.publish_date ? new Date(b.publish_date) : new Date(),
            cover_image: b.cover_image || '',
            description: b.description || '',
            chapters: b.chapters || [
              {
                chapter_number: 1,
                title: 'Chapter 1',
                content: b.sample_text || 'Chapter text begins here...',
              },
            ],
          },
        },
        upsert: true,
      },
    }));

    const result = await Book.bulkWrite(operations);
    res.json({
      success: true,
      message: `Processed ${books.length} books successfully.`,
      result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Import Interactions from JSON or parsed CSV
 */
exports.importInteractions = async (req, res) => {
  try {
    const { interactions } = req.body;
    if (!interactions || !Array.isArray(interactions)) {
      return res.status(400).json({ success: false, message: 'Invalid payload: "interactions" array required.' });
    }

    const operations = interactions.map(i => {
      const type = (i.interaction_type || 'view').toLowerCase();
      return {
        updateOne: {
          filter: { user_id: String(i.user_id), book_id: String(i.book_id) },
          update: {
            $set: {
              user_id: String(i.user_id),
              book_id: String(i.book_id),
              interaction_type: ['like', 'read', 'view'].includes(type) ? type : 'view',
              views_count: Number(i.views_count) || 1,
              rating: i.rating ? Number(i.rating) : null,
              comment: i.comment || '',
              last_interaction_at: i.last_interaction_at ? new Date(i.last_interaction_at) : new Date(),
            },
          },
          upsert: true,
        },
      };
    });

    const result = await Interaction.bulkWrite(operations);
    res.json({
      success: true,
      message: `Processed ${interactions.length} interactions successfully.`,
      result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get current system status and counts
 */
exports.getStats = async (req, res) => {
  try {
    const usersCount = await User.countDocuments();
    const booksCount = await Book.countDocuments();
    const interactionsCount = await Interaction.countDocuments();
    const analyticsCount = await Analytics.countDocuments();

    res.json({
      success: true,
      counts: {
        users: usersCount,
        books: booksCount,
        interactions: interactionsCount,
        analytics: analyticsCount,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

