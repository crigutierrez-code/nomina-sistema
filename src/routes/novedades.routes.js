const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/novedades.controller');
const { authenticateToken } = require('../middlewares/auth');

router.use(authenticateToken);

router.get('/tipos', ctrl.getTiposNovedad);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.post('/:id/aprobar', ctrl.aprobar);
router.post('/:id/rechazar', ctrl.rechazar);

module.exports = router;
