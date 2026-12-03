const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  user_id: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  age: {
    type: Number,
    required: true,
  },
  reading_frequency: {
    type: String,
    enum: ['daily', 'weekly'],
    required: true,
  },
  preferred_genre: {
    type: String,
    required: true,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', UserSchema);

