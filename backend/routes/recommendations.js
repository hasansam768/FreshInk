const express = require('express');
const router = express.Router();
const recommendationController = require('../controllers/recommendationController');

router.get('/personalized', recommendationController.getPersonalizedRecommendations);
router.get('/spotlight', recommendationController.getFairSpotlight);
router.get('/peers/:book_id', recommendationController.getClusterRecommendations);
router.post('/recalculate', recommendationController.computeClustersAndScores);

// ML Model direct endpoints
router.post('/predict-cluster', recommendationController.predictClusterWithModel);
router.get('/model-recommendations', recommendationController.getModelRecommendations);

module.exports = router;

