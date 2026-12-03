const mongoose = require('mongoose');

const InteractionSchema = new mongoose.Schema(
  {
    user_id: {
      type: String,
      required: true,
      index: true,
    },
    book_id: {
      type: String,
      required: true,
      index: true,
    },
    interaction_type: {
      type: String,
      enum: ['view', 'read', 'like', 'unlike', 'rate', 'comment'],
      default: 'view',
      required: true,
    },
    views_count: {
      type: Number,
      default: 1,
    },
    rating: {
      type: Number,
      min: 1,
      max: 10,
      default: null,
    },
    comment: {
      type: String,
      default: '',
    },
    last_interaction_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Non-unique compound index for fast history retrieval
InteractionSchema.index({ user_id: 1, book_id: 1, last_interaction_at: -1 });

module.exports = mongoose.model('Interaction', InteractionSchema);
