const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reportes.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/nomina/periodo/:periodo_id', ctrl.getNominaPorPeriodo);
router.get('/costo/periodo/:periodo_id', ctrl.getCostoTotalPeriodo);
router.get('/estadisticas', ctrl.getEstadisticasPorTipo);
router.get('/nomina/pdf/:periodo_id', ctrl.exportarPDF);
router.get('/liquidacion/pdf/:id', ctrl.exportarLiquidacionPDF);

module.exports = router;
