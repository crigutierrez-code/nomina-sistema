const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/empleados.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.deactivate);
router.get('/:id/historial', ctrl.getHistorial);

module.exports = router;
