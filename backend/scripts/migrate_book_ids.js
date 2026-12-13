const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const ID_MAP = {
  b1: '1',
  b2: '2',
  b3: '3',
  b4: '4',
  b5: '5',
  b6: '6',
  b7: '7',
  b8: '8',
  b9: '9',
  b10: '10',
  book_1796746985013: '11',
  book_1796748316584: '12',
  book_1796875134934: '13',
};

async function migrateBookIds() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/freshink';
  await mongoose.connect(uri, { dbName: 'freshink' });
  const db = mongoose.connection.db;

  for (const [oldId, newId] of Object.entries(ID_MAP)) {
    const bRes = await db.collection('books').updateMany({ book_id: oldId }, { $set: { book_id: newId } });
    const iRes = await db.collection('interactions').updateMany({ book_id: oldId }, { $set: { book_id: newId } });
    const aRes = await db.collection('analytics').updateMany({ book_id: oldId }, { $set: { book_id: newId } });
    console.log(
      `${oldId} -> ${newId}: books=${bRes.modifiedCount}, interactions=${iRes.modifiedCount}, analytics=${aRes.modifiedCount}`
    );
  }

  const books = await db
    .collection('books')
    .find({}, { projection: { book_id: 1, title: 1, author: 1, genre: 1, _id: 0 } })
    .toArray();
  console.log('\nCurrent MongoDB books (' + books.length + '):');
  console.table(books.sort((a, b) => Number(a.book_id) - Number(b.book_id)));

  const distinctInterBooks = await db.collection('interactions').distinct('book_id');
  console.log('Distinct book_ids in interactions:', distinctInterBooks.sort((a, b) => Number(a) - Number(b)));

  await mongoose.disconnect();
}

migrateBookIds().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
