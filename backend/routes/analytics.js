const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');

router.get('/writer-dashboard', analyticsController.getWriterAnalytics);
router.get('/model-rules', analyticsController.getMinedAssociationRules);
router.get('/comments', analyticsController.getAllComments);

module.exports = router;

