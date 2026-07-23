const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/liquidaciones.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.post('/calcular', ctrl.calcular);
router.post('/calcular-guardar', ctrl.calcularYGuardar);
router.get('/', ctrl.getAll);
router.get('/:id/detalle', ctrl.getDetalle);
router.post('/:id/aprobar', ctrl.aprobar);

module.exports = router;
