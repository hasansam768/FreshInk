require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Interaction = require('../models/Interaction');

async function diagnose() {
  console.log('=== Task 1: Diagnosis ===');
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/freshink';
  const conn = await mongoose.connect(uri, { dbName: 'freshink' });

  console.log('Database Name:', conn.connection.name);
  console.log('Database Host:', conn.connection.host);
  console.log('Interaction Collection Name:', Interaction.collection.name);

  const indexes = await Interaction.collection.getIndexes();
  console.log('\nCurrent Interaction Collection Indexes:');
  console.log(JSON.stringify(indexes, null, 2));

  const countBefore = await Interaction.countDocuments();
  console.log('\nDocument count BEFORE test insert:', countBefore);

  // If unique index exists on user_id and book_id, drop it
  if (indexes['user_id_1_book_id_1']) {
    console.log('Dropping unique index user_id_1_book_id_1...');
    await Interaction.collection.dropIndex('user_id_1_book_id_1');
    console.log('Index dropped successfully.');
  } else {
    console.log('No user_id_1_book_id_1 index found to drop.');
  }

  const indexesAfter = await Interaction.collection.getIndexes();
  console.log('\nIndexes after drop:');
  console.log(JSON.stringify(indexesAfter, null, 2));

  // Test insert a document
  const testDoc = await Interaction.create({
    user_id: 'diag_test_user',
    book_id: 'diag_test_book',
    interaction_type: 'view',
    last_interaction_at: new Date(),
  });
  console.log('Created test doc:', testDoc._id);

  const countAfter = await Interaction.countDocuments();
  console.log('Document count AFTER test insert:', countAfter);

  // Clean up test doc
  await Interaction.deleteOne({ _id: testDoc._id });
  console.log('Cleaned up test doc. Final count:', await Interaction.countDocuments());

  await mongoose.disconnect();
}

diagnose().catch(err => {
  console.error('Diagnostic error:', err);
  process.exit(1);
});

