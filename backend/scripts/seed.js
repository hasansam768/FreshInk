require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Book = require('../models/Book');
const User = require('../models/User');
const Interaction = require('../models/Interaction');
const Analytics = require('../models/Analytics');
const KMeans = require('../algorithms/kmeans');
const { calculateEngagementScore, calculateDaysSincePublished } = require('../algorithms/scoring');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/freshink';

const now = new Date();
const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

const sampleBooks = [
  {
    book_id: 'b1',
    title: 'The Dragon Realm',
    author: 'A. Stone',
    genre: 'Fantasy',
    publish_date: daysAgo(60),
    cover_image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80',
    description: 'An epic high-fantasy saga following the awakening of primordial drakes and the fractured alliances of the Five High Realms.',
    chapters: [
      {
        chapter_number: 1,
        title: 'The Awakening Peak',
        content: 'Smoke curled from the crags of Mount Vaelen, not from molten rock, but from the slow, measured breathing of a beast asleep for five centuries.',
      },
      {
        chapter_number: 2,
        title: 'Embers of Alliance',
        content: 'In the silver halls of Alderdale, word of the mountain tremor was met with quiet dread and unsheathed steel.',
      },
      {
        chapter_number: 3,
        title: 'The First Flight',
        content: 'Wings span across the crimson dawn, casting shadows that eclipsed the fortress below in total silence.',
      },
    ],
  },
  {
    book_id: 'b2',
    title: 'Shadows of Magic',
    author: 'K. Rivers',
    genre: 'Fantasy',
    publish_date: daysAgo(65),
    cover_image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=500&auto=format&fit=crop&q=80',
    description: 'A journey that unfolds across ancient realms where magic is not merely cast, but remembered through the quiet resonance of the stones and shadows.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Chapter 1: The Resonance',
        content: `The hour starts of that in beautiful, readable serif type. Text with beautiful, readable in a beautiful texture, with generous spacing. Generous spacing and the read that sip to thought the pillatostrey in the world's and vastation of the suite.

The as and how the name nnamtlite serif type, underwilde the nose in the book together. A journey that unfolds across ancient realms where magic is not merely cast, but remembered through the quiet resonance of the stones and shadows.

Every chapter breathes with subtle rhythm, inviting the reader to immerse themselves deeply rather than skim the surface.`,
      },
      {
        chapter_number: 2,
        title: 'Chapter 2: Echoes in Granite',
        content: 'Deep in the subterranean sanctum, symbols glowed with azure luminesce upon touch. Kaelen traced the grooves, feeling the pulse of three centuries of memory.',
      },
      {
        chapter_number: 3,
        title: 'Chapter 3: The Veil Parted',
        content: 'When the lunar alignment struck meridian, the boundary between physical earth and astral weave dissolved like fog beneath the sun.',
      },
    ],
  },
  {
    book_id: 'b3',
    title: 'Galaxy of Marol',
    author: 'C. Vance',
    genre: 'Sci-Fi',
    publish_date: daysAgo(80),
    cover_image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&auto=format&fit=crop&q=80',
    description: 'Top rising space opera time-normalized score following a lone scout discovering a megastructure Dyson sphere orbiting an ancient dying star.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Signal in the Void',
        content: 'The long-range tachyon array picked up a harmonic pulse that defied every standard spectral classification in the Marol quadrant.',
      },
      {
        chapter_number: 2,
        title: 'The Megastructure',
        content: 'It stretched across seventy million kilometers of empty vacuum: a cage of dark alloy capturing the dying radiance of an amber giant.',
      },
    ],
  },
  {
    book_id: 'b4',
    title: 'Galaxy Patrol',
    author: 'M. Chen',
    genre: 'Sci-Fi',
    publish_date: daysAgo(90),
    cover_image: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400&auto=format&fit=crop&q=80',
    description: 'Outer colony defense fleets confront stealth drone incursions along the fractured asteroid perimeter.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Perimeter Breach',
        content: 'Radar station 09 blipped once, twice, and then went dead cold. Lieutenant Chen signaled general quarters immediately.',
      },
      {
        chapter_number: 2,
        title: 'Asteroid Hideaway',
        content: 'Behind the nickel-iron crust of Asteroid 449-B, thrusters were silenced and passive infrared sensors strained into the dark.',
      },
    ],
  },
  {
    book_id: 'b5',
    title: 'Last Breath on Earth',
    author: 'R. Lediram',
    genre: 'Romance',
    publish_date: daysAgo(120),
    cover_image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&auto=format&fit=crop&q=80',
    description: 'In the quiet twilight of a terraformed greenhouse, two botanists find an unyielding bond as the atmosphere outside settles forever.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Petals in the Dust',
        content: 'The glass dome held the scent of jasmine and wet loam, the last surviving breath of an old world outside its reinforced walls.',
      },
      {
        chapter_number: 2,
        title: 'Promises in Amber',
        content: 'Elena handed Marcus the sealed seed capsule. "If we plant this tomorrow, we are promising to be here for the harvest."',
      },
    ],
  },
  {
    book_id: 'b6',
    title: 'The Silent Cipher',
    author: 'Elena Rostova',
    genre: 'Mystery',
    publish_date: daysAgo(45),
    cover_image: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&auto=format&fit=crop&q=80',
    description: 'A mathematical cipher hidden inside antique music sheets points to an unsolved theft from the Imperial Treasury.',
    chapters: [
      {
        chapter_number: 1,
        title: 'The Allegro Key',
        content: 'The sixteenth notes in the violin sonata did not follow standard harmonic scales; they mapped directly to longitude coordinates.',
      },
    ],
  },
  {
    book_id: 'b7',
    title: 'Echoes of Starlight',
    author: 'Marcus Ward',
    genre: 'Sci-Fi',
    publish_date: daysAgo(30),
    cover_image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=400&auto=format&fit=crop&q=80',
    description: 'Quantum entangled comms link a researcher in orbital habitat Vega-7 to a mysterious consciousness deep within Jupiter’s radiation belt.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Entangled Call',
        content: 'Zero-latency transmission should be impossible across 600 million kilometers. Yet the telemetry came through without a microsecond of delay.',
      },
    ],
  },
  {
    book_id: 'b8',
    title: 'Whispers in the Mist',
    author: 'Hannah Abbott',
    genre: 'Romance',
    publish_date: daysAgo(50),
    cover_image: 'https://images.unsplash.com/photo-1476275466078-4007374efbbe?w=400&auto=format&fit=crop&q=80',
    description: 'A solitary lighthouse keeper on the storm-battered coast receives handwritten letters swept ashore in sealed mahogany boxes.',
    chapters: [
      {
        chapter_number: 1,
        title: 'The Driftwood Box',
        content: 'The tide receded before sunrise, leaving behind a lacquered box sealed with crimson wax untouched by salt water.',
      },
    ],
  },
  {
    book_id: 'b9',
    title: "The Alchemist's Secret",
    author: 'Julian Drake',
    genre: 'Fantasy',
    publish_date: daysAgo(75),
    cover_image: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=400&auto=format&fit=crop&q=80',
    description: 'Transmutation scrolls, eternal elixirs, and the secretive Order of the Golden Crucible in medieval Prague.',
    chapters: [
      {
        chapter_number: 1,
        title: 'The Quicksilver Flask',
        content: 'The liquid remained at boiling temperature without flame. Julian blew gently over the vial, watching vapor crystallize into golden dust.',
      },
    ],
  },
  {
    book_id: 'b10',
    title: 'Midnight in Kyoto',
    author: 'Kenji Sato',
    genre: 'Mystery',
    publish_date: daysAgo(40),
    cover_image: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=400&auto=format&fit=crop&q=80',
    description: 'A rain-slicked noir detective thriller through the lantern-lit alleys and wooden teahouses of Gion.',
    chapters: [
      {
        chapter_number: 1,
        title: 'Puddle Reflections',
        content: 'Rain tapped a relentless tempo against the corrugated eaves of Pontocho alley. Sato flicked his lighter, illuminating footsteps leading into darkness.',
      },
    ],
  },
];

const sampleUsers = [
  { user_id: 'user_1', age: 24, reading_frequency: 'daily', preferred_genre: 'Fantasy' },
  { user_id: 'user_2', age: 28, reading_frequency: 'weekly', preferred_genre: 'Romance' },
  { user_id: 'user_3', age: 31, reading_frequency: 'daily', preferred_genre: 'Sci-Fi' },
  { user_id: 'user_4', age: 22, reading_frequency: 'weekly', preferred_genre: 'Fantasy' },
  { user_id: 'user_5', age: 29, reading_frequency: 'daily', preferred_genre: 'Romance' },
  { user_id: 'user_6', age: 35, reading_frequency: 'weekly', preferred_genre: 'Mystery' },
  { user_id: 'user_7', age: 27, reading_frequency: 'daily', preferred_genre: 'Sci-Fi' },
  { user_id: 'user_8', age: 23, reading_frequency: 'weekly', preferred_genre: 'Fantasy' },
  { user_id: 'user_9', age: 33, reading_frequency: 'daily', preferred_genre: 'Romance' },
  { user_id: 'user_10', age: 26, reading_frequency: 'daily', preferred_genre: 'Mystery' },
  { user_id: 'user_11', age: 21, reading_frequency: 'daily', preferred_genre: 'Fantasy' },
  { user_id: 'user_12', age: 30, reading_frequency: 'weekly', preferred_genre: 'Sci-Fi' },
  { user_id: 'user_13', age: 25, reading_frequency: 'daily', preferred_genre: 'Romance' },
  { user_id: 'user_14', age: 34, reading_frequency: 'weekly', preferred_genre: 'Fantasy' },
  { user_id: 'user_15', age: 28, reading_frequency: 'daily', preferred_genre: 'Sci-Fi' },
  { user_id: 'user_16', age: 32, reading_frequency: 'weekly', preferred_genre: 'Romance' },
  { user_id: 'user_17', age: 29, reading_frequency: 'daily', preferred_genre: 'Mystery' },
  { user_id: 'user_18', age: 24, reading_frequency: 'daily', preferred_genre: 'Fantasy' },
  { user_id: 'user_19', age: 36, reading_frequency: 'weekly', preferred_genre: 'Sci-Fi' },
  { user_id: 'user_20', age: 23, reading_frequency: 'daily', preferred_genre: 'Romance' },
];

const sampleInteractions = [
  // b2: Shadows of Magic (High engagement hero book)
  { user_id: 'user_1', book_id: 'b2', interaction_type: 'like', views_count: 12, rating: 10, comment: 'The hour starts in beautiful readable serif type! Incredible atmosphere.', last_interaction_at: daysAgo(2) },
  { user_id: 'user_4', book_id: 'b2', interaction_type: 'like', views_count: 8, rating: 9, comment: 'Loved the quiet resonance of the stones and magic lore.', last_interaction_at: daysAgo(3) },
  { user_id: 'user_8', book_id: 'b2', interaction_type: 'read', views_count: 6, rating: 9, comment: 'Every chapter breathes with subtle rhythm.', last_interaction_at: daysAgo(5) },
  { user_id: 'user_11', book_id: 'b2', interaction_type: 'like', views_count: 10, rating: 10, comment: 'One of the best fantasy opening chapters I have read all year.', last_interaction_at: daysAgo(1) },
  { user_id: 'user_14', book_id: 'b2', interaction_type: 'read', views_count: 5, rating: 8, comment: 'Excited for the next chapter release!', last_interaction_at: daysAgo(7) },
  { user_id: 'user_18', book_id: 'b2', interaction_type: 'like', views_count: 9, rating: 9, comment: 'Rich storytelling and gorgeous world details.', last_interaction_at: daysAgo(4) },

  // b1: The Dragon Realm (High engagement fantasy spotlight)
  { user_id: 'user_1', book_id: 'b1', interaction_type: 'like', views_count: 14, rating: 10, comment: 'Epic dragon worldbuilding and tension.', last_interaction_at: daysAgo(6) },
  { user_id: 'user_4', book_id: 'b1', interaction_type: 'like', views_count: 9, rating: 9, comment: 'High-stakes fantasy done right.', last_interaction_at: daysAgo(8) },
  { user_id: 'user_8', book_id: 'b1', interaction_type: 'read', views_count: 7, rating: 8, comment: 'The battle sequence was intense!', last_interaction_at: daysAgo(10) },
  { user_id: 'user_11', book_id: 'b1', interaction_type: 'like', views_count: 11, rating: 10, comment: 'Loved the ancient lore and mountain descriptions.', last_interaction_at: daysAgo(4) },
  { user_id: 'user_18', book_id: 'b1', interaction_type: 'read', views_count: 8, rating: 9, comment: 'Great characters and pacing.', last_interaction_at: daysAgo(12) },

  // b3: Galaxy of Marol (Sci-Fi spotlight)
  { user_id: 'user_3', book_id: 'b3', interaction_type: 'like', views_count: 15, rating: 10, comment: 'The concept of the planetary Dyson sphere is masterclass sci-fi.', last_interaction_at: daysAgo(5) },
  { user_id: 'user_7', book_id: 'b3', interaction_type: 'like', views_count: 12, rating: 9, comment: 'Smart hard sci-fi with authentic astronomical science.', last_interaction_at: daysAgo(8) },
  { user_id: 'user_12', book_id: 'b3', interaction_type: 'read', views_count: 8, rating: 8, comment: 'Pacing is superb throughout Chapter 2.', last_interaction_at: daysAgo(11) },
  { user_id: 'user_15', book_id: 'b3', interaction_type: 'like', views_count: 10, rating: 9, comment: 'Genuinely atmospheric cosmic mystery.', last_interaction_at: daysAgo(7) },

  // b4: Galaxy Patrol
  { user_id: 'user_3', book_id: 'b4', interaction_type: 'read', views_count: 9, rating: 8, comment: 'Fast, tactical space combat.', last_interaction_at: daysAgo(14) },
  { user_id: 'user_7', book_id: 'b4', interaction_type: 'like', views_count: 11, rating: 9, comment: 'Chen is a brilliant protagonist.', last_interaction_at: daysAgo(10) },
  { user_id: 'user_12', book_id: 'b4', interaction_type: 'read', views_count: 6, rating: 8, comment: 'Solid worldbuilding on outer colonies.', last_interaction_at: daysAgo(15) },
  { user_id: 'user_19', book_id: 'b4', interaction_type: 'like', views_count: 8, rating: 9, comment: 'Action packed and engaging.', last_interaction_at: daysAgo(9) },

  // b5: Last Breath on Earth (Romance Apriori pattern: read -> like after full reads)
  { user_id: 'user_2', book_id: 'b5', interaction_type: 'like', views_count: 10, rating: 9, comment: 'Heartfelt emotional journey. Cried at the end of chapter 2.', last_interaction_at: daysAgo(12) },
  { user_id: 'user_5', book_id: 'b5', interaction_type: 'like', views_count: 8, rating: 10, comment: 'Voted immediately after finishing! Such delicate writing.', last_interaction_at: daysAgo(14) },
  { user_id: 'user_9', book_id: 'b5', interaction_type: 'like', views_count: 11, rating: 9, comment: 'The greenhouse setting is so poetic.', last_interaction_at: daysAgo(8) },
  { user_id: 'user_13', book_id: 'b5', interaction_type: 'like', views_count: 9, rating: 10, comment: '10/10 love story.', last_interaction_at: daysAgo(16) },
  { user_id: 'user_16', book_id: 'b5', interaction_type: 'read', views_count: 6, rating: 8, comment: 'Loved the prose.', last_interaction_at: daysAgo(18) },
  { user_id: 'user_20', book_id: 'b5', interaction_type: 'like', views_count: 12, rating: 9, comment: 'A tender masterpiece.', last_interaction_at: daysAgo(10) },

  // b6: The Silent Cipher (Mystery)
  { user_id: 'user_6', book_id: 'b6', interaction_type: 'like', views_count: 10, rating: 9, comment: 'The musical cryptogram was genius.', last_interaction_at: daysAgo(4) },
  { user_id: 'user_10', book_id: 'b6', interaction_type: 'read', views_count: 7, rating: 8, comment: 'Clever clues and fast tempo.', last_interaction_at: daysAgo(6) },
  { user_id: 'user_17', book_id: 'b6', interaction_type: 'like', views_count: 9, rating: 9, comment: 'Could not put it down.', last_interaction_at: daysAgo(5) },

  // b7: Echoes of Starlight (Sci-Fi)
  { user_id: 'user_3', book_id: 'b7', interaction_type: 'like', views_count: 8, rating: 9, comment: 'Fascinating quantum comms concept.', last_interaction_at: daysAgo(2) },
  { user_id: 'user_7', book_id: 'b7', interaction_type: 'read', views_count: 6, rating: 8, comment: 'Strong start to a new space series.', last_interaction_at: daysAgo(3) },
  { user_id: 'user_15', book_id: 'b7', interaction_type: 'like', views_count: 9, rating: 9, comment: 'Mind-bending premise!', last_interaction_at: daysAgo(1) },

  // b8: Whispers in the Mist (Romance)
  { user_id: 'user_2', book_id: 'b8', interaction_type: 'like', views_count: 7, rating: 9, comment: 'The letters swept ashore are so romantic.', last_interaction_at: daysAgo(7) },
  { user_id: 'user_5', book_id: 'b8', interaction_type: 'like', views_count: 8, rating: 9, comment: 'Atmospheric Scottish coastline romance.', last_interaction_at: daysAgo(9) },
  { user_id: 'user_9', book_id: 'b8', interaction_type: 'read', views_count: 5, rating: 8, comment: 'Enjoyed every sentence.', last_interaction_at: daysAgo(11) },

  // b9: The Alchemist's Secret (Fantasy)
  { user_id: 'user_1', book_id: 'b9', interaction_type: 'read', views_count: 6, rating: 8, comment: 'Fascinating medieval alchemy mechanics.', last_interaction_at: daysAgo(15) },
  { user_id: 'user_4', book_id: 'b9', interaction_type: 'like', views_count: 9, rating: 9, comment: 'Prague setting creates immense mood.', last_interaction_at: daysAgo(13) },
  { user_id: 'user_11', book_id: 'b9', interaction_type: 'like', views_count: 8, rating: 9, comment: 'Full of dark academic magic.', last_interaction_at: daysAgo(10) },

  // b10: Midnight in Kyoto (Mystery)
  { user_id: 'user_6', book_id: 'b10', interaction_type: 'like', views_count: 11, rating: 10, comment: 'Rain-soaked neon noir perfection.', last_interaction_at: daysAgo(3) },
  { user_id: 'user_10', book_id: 'b10', interaction_type: 'like', views_count: 9, rating: 9, comment: 'Sato is the detective we needed.', last_interaction_at: daysAgo(4) },
  { user_id: 'user_17', book_id: 'b10', interaction_type: 'read', views_count: 7, rating: 8, comment: 'Atmosphere jumps off the page.', last_interaction_at: daysAgo(7) },
];

async function seedDatabase() {
  console.log(`[FreshInk] Connecting to MongoDB: ${MONGODB_URI}...`);
  const conn = await mongoose.connect(MONGODB_URI, {
    dbName: 'freshink',
    serverSelectionTimeoutMS: 5000,
  });
  console.log(`[FreshInk] Connected! Database Name: "${conn.connection.name}"`);

  // Clear existing collections
  await Promise.all([
    Book.deleteMany({}),
    User.deleteMany({}),
    Interaction.deleteMany({}),
    Analytics.deleteMany({}),
  ]);
  console.log('[FreshInk] Cleared old collections.');

  // Insert Users
  const insertedUsers = await User.insertMany(sampleUsers);
  console.log(`[FreshInk] Inserted ${insertedUsers.length} Users.`);

  // Insert Books
  const insertedBooks = await Book.insertMany(sampleBooks);
  console.log(`[FreshInk] Inserted ${insertedBooks.length} Books.`);

  // Insert Interactions
  const insertedInteractions = await Interaction.insertMany(sampleInteractions);
  console.log(`[FreshInk] Inserted ${insertedInteractions.length} Interactions.`);

  // Compute Analytics via K-Means and Fair Scoring Engine
  console.log('[FreshInk] Running K-Means Clustering and Fair Engagement Scoring...');
  const books = await Book.find().lean();
  const aggregation = await Interaction.aggregate([
    {
      $group: {
        _id: '$book_id',
        total_views: { $sum: '$views_count' },
        total_reads: {
          $sum: { $cond: [{ $in: ['$interaction_type', ['read', 'like']] }, 1, 0] },
        },
        total_likes: {
          $sum: { $cond: [{ $eq: ['$interaction_type', 'like'] }, 1, 0] },
        },
        unique_users: { $addToSet: '$user_id' },
      },
    },
  ]);

  const statsMap = new Map(aggregation.map(a => [a._id, a]));

  const datasetForKMeans = books.map(book => {
    const stats = statsMap.get(book.book_id) || {
      total_views: 0,
      total_reads: 0,
      total_likes: 0,
      unique_users: [],
    };

    const days = calculateDaysSincePublished(book.publish_date);
    const score = calculateEngagementScore(stats.total_reads, stats.total_likes, stats.total_views, days);

    const readsPerDay = stats.total_reads / days;
    const likeReadRatio = stats.total_reads > 0 ? stats.total_likes / stats.total_reads : 0;
    const viewVelocity = stats.total_views / days;

    return {
      book_id: book.book_id,
      days_since_published: days,
      engagement_score: score,
      reads_count: stats.total_reads,
      likes_count: stats.total_likes,
      views_count: stats.total_views,
      vector: [readsPerDay, likeReadRatio, viewVelocity, score],
    };
  });

  const k = Math.min(4, Math.max(2, Math.floor(books.length / 3)));
  const kmeans = new KMeans(k);
  const clusteredResults = kmeans.fit(datasetForKMeans);
  const clusterMap = new Map(clusteredResults.map(c => [c.book_id, c]));

  const analyticsDocs = datasetForKMeans.map(item => {
    const clusterInfo = clusterMap.get(item.book_id) || { cluster_id: 0, cluster_name: 'Cohort 1' };
    return {
      book_id: item.book_id,
      cluster_id: clusterInfo.cluster_id,
      cluster_name: clusterInfo.cluster_name,
      engagement_score: item.engagement_score,
      reads_count: item.reads_count,
      likes_count: item.likes_count,
      views_count: item.views_count,
      days_since_published: item.days_since_published,
      calculated_at: new Date(),
    };
  });

  const insertedAnalytics = await Analytics.insertMany(analyticsDocs);
  console.log(`[FreshInk] Inserted ${insertedAnalytics.length} Analytics records across ${k} clusters.`);

  // Verify created collections in freshink database
  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log('\n[FreshInk] Database Creation Verified:');
  console.log(`  Database Name: ${conn.connection.name}`);
  console.log('  Collections:');
  for (const col of collections) {
    const count = await mongoose.connection.db.collection(col.name).countDocuments();
    console.log(`    - ${col.name}: ${count} documents`);
  }

  await mongoose.disconnect();
  console.log('\n[FreshInk] Database initialization and seeding completed successfully!');
}

seedDatabase().catch((err) => {
  console.error('[FreshInk] Seed error:', err);
  process.exit(1);
});

