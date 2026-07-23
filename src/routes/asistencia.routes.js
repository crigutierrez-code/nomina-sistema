const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/asistencia.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/', ctrl.getAll);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.get('/acumulado', ctrl.getAcumulado);

module.exports = router;
