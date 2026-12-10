const mongoose = require('mongoose');

const ChapterSchema = new mongoose.Schema({
  chapter_number: { type: Number, required: true },
  title: { type: String, default: 'Chapter' },
  content: { type: String, default: '' },
});

const BookSchema = new mongoose.Schema({
  book_id: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    index: true,
  },
  author: {
    type: String,
    required: true,
  },
  author_id: {
    type: String,
    index: true,
    default: '',
  },
  genre: {
    type: String,
    required: true,
    index: true,
  },
  publish_date: {
    type: Date,
    required: true,
  },
  cover_image: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
  chapters: [ChapterSchema],
  chapter_count: {
    type: Number,
    default: 1,
  },
  source_file_name: {
    type: String,
    default: '',
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Book', BookSchema);

