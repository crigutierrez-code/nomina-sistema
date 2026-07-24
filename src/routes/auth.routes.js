const express = require('express');
const router = express.Router();
const { login, register, me } = require('../controllers/auth.controller');
const { authenticateToken, rateLimiter } = require('../middlewares/auth');

router.post('/login', rateLimiter, login);
router.post('/register', authenticateToken, register);
router.get('/me', authenticateToken, me);

module.exports = router;
