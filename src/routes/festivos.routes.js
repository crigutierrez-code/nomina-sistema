const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/festivos.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/', ctrl.getAll);
router.post('/', ctrl.create);
router.delete('/:id', ctrl.remove);

module.exports = router;
