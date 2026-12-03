const express = require('express');
const router = express.Router();
const dataController = require('../controllers/dataController');

router.post('/users', dataController.importUsers);
router.post('/books', dataController.importBooks);
router.post('/interactions', dataController.importInteractions);
router.get('/stats', dataController.getStats);

module.exports = router;

