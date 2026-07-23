const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/nomina.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.post('/calcular', ctrl.calcular);
router.post('/calcular-guardar', ctrl.calcularYGuardar);
router.get('/periodo/:periodo_id', ctrl.getPorPeriodo);
router.post('/periodo/:periodo_id/calcular-todo', ctrl.calcularPeriodo);
router.get('/:id/detalle', ctrl.getDetalle);
router.post('/:id/aprobar', ctrl.aprobar);

module.exports = router;
