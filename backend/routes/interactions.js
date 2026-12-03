const express = require('express');
const router = express.Router();
const interactionController = require('../controllers/interactionController');

router.post('/', interactionController.recordInteraction);
router.get('/user/:user_id', interactionController.getUserInteractions);
router.get('/user/:user_id/book/:book_id', interactionController.getUserBookInteraction);

module.exports = router;

