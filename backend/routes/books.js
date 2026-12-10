const express = require('express');
const multer = require('multer');
const router = express.Router();
const bookController = require('../controllers/bookController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max per file
  },
});

router.get('/', bookController.getBooks);
router.get('/:id', bookController.getBookById);

// Parse an uploaded story document (.pdf, .doc, .docx) to preview chapter count & titles
router.post('/parse-document', upload.single('storyFile'), bookController.parseStoryDocument);

// Create book (supports multipart/form-data with storyFile + coverFile, or JSON)
router.post(
  '/',
  upload.fields([
    { name: 'storyFile', maxCount: 1 },
    { name: 'coverFile', maxCount: 1 },
  ]),
  bookController.createBook
);

module.exports = router;
