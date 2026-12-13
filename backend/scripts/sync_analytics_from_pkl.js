const mongoose = require('mongoose');
const path = require('path');
const assert = require('assert');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function syncAndVerify() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/freshink';
  await mongoose.connect(uri, { dbName: 'freshink' });
  const db = mongoose.connection.db;

  const books = await db.collection('books').find().toArray();
  const ids = books.map(b => String(b.book_id));

  const mlRes = await (await fetch('http://localhost:5001/recommendations/book-scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ book_ids: ids }),
  })).json();
  assert(mlRes.success, 'ML book-scores call failed');

  for (const [id, info] of Object.entries(mlRes.scores)) {
    await db.collection('analytics').updateOne(
      { book_id: id },
      {
        $set: {
          cluster_id: info.cluster_id,
          cluster_name: info.cluster_name,
          engagement_score: info.engagement_score,
        },
      }
    );
  }
  await mongoose.disconnect();

  const [booksAll, book1, recsU13, spotlight, peers11, writerStone] = await Promise.all([
    fetch('http://localhost:5000/api/books?limit=50').then(r => r.json()),
    fetch('http://localhost:5000/api/books/1').then(r => r.json()),
    fetch('http://localhost:5000/api/recommendations/personalized?user_id=user_13').then(r => r.json()),
    fetch('http://localhost:5000/api/recommendations/spotlight?limit=13').then(r => r.json()),
    fetch('http://localhost:5000/api/recommendations/peers/11').then(r => r.json()),
    fetch('http://localhost:5000/api/analytics/writer-dashboard?author_id=' + encodeURIComponent('A. Stone')).then(r => r.json()),
  ]);

  const sCatalog = booksAll.data.find(b => b.book_id === '1')?.engagement_score;
  const sDetail = book1.data?.engagement_score;
  const sRec = recsU13.data.find(b => b.book_id === '1')?.engagement_score;
  const sSpot = spotlight.data.find(b => b.book_id === '1')?.engagement_score;
  const sPeer = peers11.data.find(b => b.book_id === '1')?.engagement_score;
  const sWriterAvg = writerStone.metrics?.normalizedEngagementScore;

  console.log('The Dragon Realm (book_id=1) engagement_score across ALL endpoints:');
  console.log({
    pkl_raw: mlRes.scores['1'].engagement_score,
    catalog_getBooks: sCatalog,
    reader_getBookById: sDetail,
    home_personalized: sRec,
    home_spotlight: sSpot,
    reader_clusterPeers: sPeer,
    writer_AStone_dashboard_avg: sWriterAvg,
    formatted_everywhere: Number(sDetail).toFixed(3),
  });

  const expected3 = Number(mlRes.scores['1'].engagement_score).toFixed(3);
  assert.strictEqual(Number(sCatalog).toFixed(3), expected3);
  assert.strictEqual(Number(sDetail).toFixed(3), expected3);
  assert.strictEqual(Number(sRec).toFixed(3), expected3);
  assert.strictEqual(Number(sSpot).toFixed(3), expected3);
  assert.strictEqual(Number(sPeer).toFixed(3), expected3);
  assert.strictEqual(Number(sWriterAvg).toFixed(3), expected3);
  console.log('ALL ENDPOINTS MATCH EXACTLY ->', expected3);
}

syncAndVerify().catch(err => {
  console.error('Failed:', err);
  process.exit(1);
});
