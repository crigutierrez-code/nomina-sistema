const express = require('express');
const router = express.Router();
const { login, register, me } = require('../controllers/auth.controller');
const { authenticateToken } = require('../middlewares/auth');

router.post('/login', login);
router.post('/register', register);
router.get('/me', authenticateToken, me);

module.exports = router;
