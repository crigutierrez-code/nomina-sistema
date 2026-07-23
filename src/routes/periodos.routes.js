const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/periodos.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.post('/:id/cerrar', ctrl.cerrar);
router.post('/:id/liquidar', ctrl.liquidar);

module.exports = router;
