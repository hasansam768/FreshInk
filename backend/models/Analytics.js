const mongoose = require('mongoose');

const AnalyticsSchema = new mongoose.Schema({
  book_id: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  cluster_id: {
    type: Number,
    required: true,
    index: true,
  },
  cluster_name: {
    type: String,
    default: '',
  },
  engagement_score: {
    type: Number,
    required: true,
    index: true,
  },
  reads_count: {
    type: Number,
    default: 0,
  },
  likes_count: {
    type: Number,
    default: 0,
  },
  views_count: {
    type: Number,
    default: 0,
  },
  days_since_published: {
    type: Number,
    default: 1,
  },
  calculated_at: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Analytics', AnalyticsSchema);

