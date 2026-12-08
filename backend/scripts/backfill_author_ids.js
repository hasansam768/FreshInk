const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const User = require('../models/User');
const Book = require('../models/Book');

async function backfillAuthorIds() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/freshink';
  await mongoose.connect(uri, { dbName: 'freshink' });

  const users = await User.find().lean();
  const userIdSet = new Set(users.map(u => u.user_id));

  const books = await Book.find().lean();
  for (const book of books) {
    const matchedAuthorId = userIdSet.has(book.author)
      ? book.author
      : (book.author_id || book.author || '');

    await Book.updateOne(
      { _id: book._id },
      { $set: { author_id: matchedAuthorId } }
    );
  }

  const updated = await Book.find().select('book_id title author author_id').lean();
  console.log('Updated 12 books with author_id matching user_id:');
  console.table(updated.map(b => ({
    book_id: b.book_id,
    title: b.title,
    author: b.author,
    author_id: b.author_id,
    hasMatchingUser: userIdSet.has(b.author_id),
  })));

  await mongoose.disconnect();
}

backfillAuthorIds().catch(err => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
