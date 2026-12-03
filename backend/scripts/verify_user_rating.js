const mongoose = require('mongoose');

const BASE_URL = process.env.BACKEND_URL || 'http://localhost:5000/api';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/freshink';

async function runVerification() {
  console.log('====================================================');
  console.log('  FreshInk Event Log & Interaction Verification');
  console.log('====================================================\n');

  // Connect directly to MongoDB
  console.log(`Connecting directly to MongoDB: ${MONGODB_URI}...`);
  const conn = await mongoose.connect(MONGODB_URI, { dbName: 'freshink' });
  const db = mongoose.connection.db;
  const collectionName = 'interactions';
  const collection = db.collection(collectionName);

  console.log(`[Direct DB] Connected to DB: '${conn.connection.name}' on Host: '${conn.connection.host}'`);
  console.log(`[Direct DB] Using Collection: '${collection.collectionName}'\n`);

  const testUserId = 'user_3';
  const testBookId = 'b2';

  // 1. Initial count for user_3 and b2
  const countBefore = await collection.countDocuments({ user_id: testUserId, book_id: testBookId });
  console.log(`[Step 1] Initial document count in '${collectionName}' for ${testUserId} / ${testBookId}: ${countBefore}`);

  // 2. POST rate 8
  console.log(`\n[Step 2] Sending POST /api/interactions: rating = 8...`);
  const rate8Res = await fetch(`${BASE_URL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: testUserId,
      book_id: testBookId,
      interaction_type: 'rate',
      rating: 8,
    }),
  }).then(r => r.json());
  console.log('POST (rate 8) result:', rate8Res.success ? 'SUCCESS (HTTP 201)' : 'FAILED', rate8Res.data?._id);
  if (!rate8Res.success) throw new Error('Failed to record rate 8: ' + rate8Res.message);

  // 3. POST rate 9
  console.log(`\n[Step 3] Sending POST /api/interactions: rating = 9...`);
  const rate9Res = await fetch(`${BASE_URL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: testUserId,
      book_id: testBookId,
      interaction_type: 'rate',
      rating: 9,
    }),
  }).then(r => r.json());
  console.log('POST (rate 9) result:', rate9Res.success ? 'SUCCESS (HTTP 201)' : 'FAILED', rate9Res.data?._id);
  if (!rate9Res.success) throw new Error('Failed to record rate 9: ' + rate9Res.message);

  // 4. POST like
  console.log(`\n[Step 4] Sending POST /api/interactions: like...`);
  const likeRes = await fetch(`${BASE_URL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: testUserId,
      book_id: testBookId,
      interaction_type: 'like',
    }),
  }).then(r => r.json());
  console.log('POST (like) result:', likeRes.success ? 'SUCCESS (HTTP 201)' : 'FAILED', likeRes.data?._id);
  if (!likeRes.success) throw new Error('Failed to record like: ' + likeRes.message);

  // 5. Count interactions for user_3/b2 again
  const countAfter = await collection.countDocuments({ user_id: testUserId, book_id: testBookId });
  console.log(`\n[Step 5] New document count in '${collectionName}' for ${testUserId} / ${testBookId}: ${countAfter}`);
  const diff = countAfter - countBefore;
  console.log(`Count increase: +${diff} documents (Expected: +3)`);
  if (diff !== 3) {
    throw new Error(`Verification failed: Expected count to increase by 3, but increased by ${diff}`);
  }

  // 6. Test GET /api/interactions/user/:user_id/book/:book_id
  console.log(`\n[Step 6] Calling GET /api/interactions/user/${testUserId}/book/${testBookId}...`);
  const getRes = await fetch(`${BASE_URL}/interactions/user/${testUserId}/book/${testBookId}`).then(r => r.json());
  console.log('GET response:', JSON.stringify(getRes.data, null, 2));

  if (!getRes.success || !getRes.data) {
    throw new Error('Verification failed: GET endpoint returned null or success=false');
  }

  console.log(`Asserting: rating === 9 (Actual: ${getRes.data.rating})`);
  if (getRes.data.rating !== 9) {
    throw new Error(`Verification failed: Expected rating 9, got ${getRes.data.rating}`);
  }

  console.log(`Asserting: liked === true (Actual: ${getRes.data.liked})`);
  if (getRes.data.liked !== true) {
    throw new Error(`Verification failed: Expected liked === true, got ${getRes.data.liked}`);
  }

  // 7. Print the last 3 documents directly from MongoDB
  console.log(`\n[Step 7] Reading the last 3 documents directly from MongoDB ('${conn.connection.name}.${collectionName}')...`);
  const last3Docs = await collection
    .find({ user_id: testUserId, book_id: testBookId })
    .sort({ _id: -1 })
    .limit(3)
    .toArray();

  console.log('Last 3 documents directly from MongoDB collection:');
  last3Docs.forEach((doc, idx) => {
    console.log(`\n--- Document [${idx + 1}] ---`);
    console.log('  _id:                ', doc._id);
    console.log('  user_id:            ', doc.user_id);
    console.log('  book_id:            ', doc.book_id);
    console.log('  interaction_type:   ', doc.interaction_type);
    console.log('  rating:             ', doc.rating);
    console.log('  last_interaction_at:', doc.last_interaction_at);
    console.log('  createdAt:          ', doc.createdAt);
  });

  // Confirm DB name and collection
  console.log(`\n[Confirmation] Server & Direct MongoDB target:`);
  console.log(`  Database URI:       ${MONGODB_URI}`);
  console.log(`  Database Name:      ${conn.connection.name}`);
  console.log(`  Collection:         ${collectionName}`);
  console.log(`  Matched Running DB: YES (freshink / interactions)`);

  // 8. Test getBookById to confirm aggregations
  console.log(`\n[Step 8] Testing GET /api/books/${testBookId} for distinct like & rating aggregation...`);
  const bookRes = await fetch(`${BASE_URL}/books/${testBookId}`).then(r => r.json());
  if (bookRes.success && bookRes.data) {
    console.log(`  Book Title:       ${bookRes.data.title}`);
    console.log(`  Likes Count:      ${bookRes.data.likes_count} (distinct users)`);
    console.log(`  Average Rating:   ${bookRes.data.average_rating}`);
    console.log(`  Comments Count:   ${bookRes.data.comments?.length}`);
  }

  await mongoose.disconnect();

  console.log('\n====================================================');
  console.log('  ALL EVENT LOG VERIFICATION CHECKS PASSED!');
  console.log('====================================================\n');
}

runVerification().catch(err => {
  console.error('\nVerification FAILED:', err);
  process.exit(1);
});
