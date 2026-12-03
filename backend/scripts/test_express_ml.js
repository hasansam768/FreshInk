const http = require('http');

async function testExpressMLEndpoints() {
  console.log('====================================================');
  console.log('  Testing Express Backend -> ML Service Integration');
  console.log('====================================================\n');

  const EXPRESS_URL = 'http://127.0.0.1:5000/api';

  // 1. Test Express /api/health
  console.log('[Test 1] Testing Express /api/health...');
  try {
    const health = await fetch(`${EXPRESS_URL}/health`).then(r => r.json());
    console.log('Express Health:', health);
  } catch (e) {
    console.error('Express health check failed:', e.message);
    process.exit(1);
  }

  // 2. Test Express /api/analytics/writer-dashboard
  console.log('\n[Test 2] Testing Express /api/analytics/writer-dashboard...');
  try {
    const writerRes = await fetch(`${EXPRESS_URL}/analytics/writer-dashboard`).then(r => r.json());
    console.log('Writer Dashboard modelSource:', writerRes.modelSource);
    console.log('Behavior patterns from Apriori model:');
    writerRes.behaviorPatterns?.forEach(p => console.log(`  * ${p.description} (${p.percentage}%)`));
    console.log('Actionable Insights:');
    writerRes.actionableInsights?.slice(0, 2).forEach(i => console.log(`  * ${i}`));
  } catch (e) {
    console.error('Writer dashboard test failed:', e.message);
    process.exit(1);
  }

  // 3. Test Express direct Apriori endpoint: /api/analytics/model-rules
  console.log('\n[Test 3] Testing Express /api/analytics/model-rules?genre=Fantasy&limit=3...');
  try {
    const rulesRes = await fetch(`${EXPRESS_URL}/analytics/model-rules?genre=Fantasy&limit=3`).then(r => r.json());
    console.log(`Fetched ${rulesRes.data?.total_rules} Fantasy rules:`);
    rulesRes.data?.rules?.slice(0, 2).forEach(r => {
      console.log(`  - [${r.antecedents.join(', ')}] => [${r.consequents.join(', ')}] (Conf: ${r.confidence}%, Lift: ${r.lift}x)`);
    });
  } catch (e) {
    console.error('Model rules test failed:', e.message);
    process.exit(1);
  }

  // 4. Test Express direct Recommendation endpoint: /api/recommendations/predict-cluster
  console.log('\n[Test 4] Testing Express /api/recommendations/predict-cluster...');
  try {
    const predRes = await fetch(`${EXPRESS_URL}/recommendations/predict-cluster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ genre: 'Sci-Fi' }),
    }).then(r => r.json());
    console.log('Cluster prediction output:', predRes);
  } catch (e) {
    console.error('Predict cluster test failed:', e.message);
    process.exit(1);
  }

  // 5. Test Express direct Recommendation endpoint: /api/recommendations/model-recommendations
  console.log('\n[Test 5] Testing Express /api/recommendations/model-recommendations?cluster_id=1&limit=3...');
  try {
    const recsRes = await fetch(`${EXPRESS_URL}/recommendations/model-recommendations?cluster_id=1&limit=3`).then(r => r.json());
    console.log(`Retrieved ${recsRes.data?.length} recommendations:`);
    recsRes.data?.forEach(b => console.log(`  - [${b.book_id}] "${b.title}" (${b.cluster_name}, score: ${b.engagement_score})`));
  } catch (e) {
    console.error('Model recommendations test failed:', e.message);
    process.exit(1);
  }

  console.log('\n====================================================');
  console.log('  EXPRESS -> ML SERVICE TESTS COMPLETED SUCCESSFULLY!');
  console.log('====================================================\n');
}

testExpressMLEndpoints();

