const http = require('http');

async function testMLService() {
  console.log('====================================================');
  console.log('  Testing FreshInk ML Microservice & Model Outputs');
  console.log('====================================================\n');

  const ML_URL = 'http://127.0.0.1:5001';

  // 1. Test /health
  console.log('[Test 1] Testing ML Service Health (/health)...');
  try {
    const healthRes = await fetch(`${ML_URL}/health`);
    const healthData = await healthRes.json();
    console.log('Health Response:', JSON.stringify(healthData, null, 2));
    if (healthData.models?.recommendation_model !== 'loaded' || healthData.models?.apriori_rules !== 'loaded') {
      throw new Error('One or more models failed to load in ML service.');
    }
  } catch (err) {
    console.error('Health test failed:', err.message);
    process.exit(1);
  }

  // 2. Test Recommendation Model: Predict Cluster
  console.log('\n[Test 2] Testing Recommendation Model (/recommendations/predict-cluster)...');
  try {
    const samplePayload = {
      book_id: 'b1',
      genre: 'Fantasy',
      user_interactions_vector: null // uses baseline SVD + one-hot genre
    };
    const predRes = await fetch(`${ML_URL}/recommendations/predict-cluster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(samplePayload),
    });
    const predData = await predRes.json();
    console.log('Prediction Output for Fantasy book:', JSON.stringify(predData, null, 2));
  } catch (err) {
    console.error('Prediction test failed:', err.message);
    process.exit(1);
  }

  // 3. Test Recommendation Model: Cluster Peers
  console.log('\n[Test 3] Testing Recommendation Model Peers (/recommendations/cluster-peers?cluster_id=0&limit=3)...');
  try {
    const peersRes = await fetch(`${ML_URL}/recommendations/cluster-peers?cluster_id=0&limit=3`);
    const peersData = await peersRes.json();
    console.log(`Retrieved ${peersData.data?.length} peer recommendations:`);
    peersData.data?.forEach((b, idx) => {
      console.log(`  ${idx + 1}. [${b.book_id}] "${b.title}" by ${b.author} (Score: ${b.engagement_score}, ${b.cluster_name})`);
    });
  } catch (err) {
    console.error('Cluster peers test failed:', err.message);
    process.exit(1);
  }

  // 4. Test Apriori Model: Association Rules
  console.log('\n[Test 4] Testing Apriori Association Rules (/analytics/association-rules?genre=Romance&limit=4)...');
  try {
    const rulesRes = await fetch(`${ML_URL}/analytics/association-rules?genre=Romance&limit=4`);
    const rulesData = await rulesRes.json();
    console.log(`Retrieved ${rulesData.data?.total_rules} Romance rules. Sample rules:`);
    rulesData.data?.rules?.slice(0, 3).forEach((r) => {
      console.log(`  - [${r.antecedents.join(', ')}] => [${r.consequents.join(', ')}] | Confidence: ${r.confidence}%, Lift: ${r.lift}x`);
      console.log(`    Insight: "${r.insight}"`);
    });
    console.log('\nGenerated Behavior Patterns:');
    rulesData.data?.behavior_patterns?.forEach((p) => {
      console.log(`  * ${p.description} (${p.percentage}%)`);
    });
  } catch (err) {
    console.error('Association rules test failed:', err.message);
    process.exit(1);
  }

  console.log('\n====================================================');
  console.log('  ALL ML SERVICE TESTS PASSED SUCCESSFULLY!          ');
  console.log('====================================================\n');
}

testMLService();

