const { calculateEngagementScore } = require('./scoring');
const KMeans = require('./kmeans');
const Apriori = require('./apriori');

console.log('--- Testing FreshInk Mathematical Formulations ---');

// 1. Scoring
const score1 = calculateEngagementScore(2, 2, 9, 100);
console.log('Calculated Fair Engagement Score (R=2, L=2, V=9, 100 days):', score1);

// 2. K-Means
const kmeans = new KMeans(2);
const dummyBooks = [
  { book_id: 'b1', vector: [0.1, 0.5, 0.8, 0.07] },
  { book_id: 'b2', vector: [0.12, 0.48, 0.82, 0.072] },
  { book_id: 'b3', vector: [0.9, 0.1, 0.2, 0.03] },
  { book_id: 'b4', vector: [0.85, 0.15, 0.25, 0.035] },
];
const clusters = kmeans.fit(dummyBooks);
console.log('K-Means clustering result:', clusters);

// 3. Apriori
const apriori = new Apriori(0.1, 0.5);
const sampleTransactions = [
  ['Romance', 'Read', 'Like'],
  ['Romance', 'Read', 'Like'],
  ['Romance', 'Read'],
  ['Fantasy', 'Read', 'WeeklyRelease'],
  ['Fantasy', 'Read', 'WeeklyRelease'],
  ['Sci-Fi', 'View'],
];
const rules = apriori.generateRules(sampleTransactions);
console.log('Apriori mined rules count:', rules.rules.length);
console.log('Apriori actionable insights:', rules.insights);

