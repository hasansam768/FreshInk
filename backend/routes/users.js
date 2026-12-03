const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

router.get('/', userController.getUsers);
router.post('/login', userController.loginUser);
router.post('/register', userController.registerUser);
router.get('/:user_id', userController.getUserById);
router.patch('/:user_id', userController.updateUserProfile);

module.exports = router;

