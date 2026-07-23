const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/parametros.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/tipos', ctrl.getAllTiposParametro);
router.post('/tipos', ctrl.createTipoParametro);

router.get('/', ctrl.getParametrosActivos);
router.get('/vigente/:tipo_parametro_id', ctrl.getParametroVigente);
router.put('/', ctrl.actualizarParametro);

router.get('/historial', ctrl.getHistorial);

router.get('/contratos', ctrl.getTiposContrato);
router.get('/contratos/:tipo_contrato_id/parametros', ctrl.getParametrosContrato);
router.post('/contratos/vincular', ctrl.vincularParametroContrato);
router.post('/contratos/desvincular', ctrl.desvincularParametroContrato);

module.exports = router;
