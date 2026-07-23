const NovedadModel = require('../models/novedad.model');

function getAll(req, res) {
  try {
    const { empleado_id, estado, tipo_novedad_id } = req.query;
    const novedades = NovedadModel.getAll({
      empleado_id: empleado_id ? parseInt(empleado_id) : undefined,
      estado,
      tipo_novedad_id: tipo_novedad_id ? parseInt(tipo_novedad_id) : undefined,
    });
    res.json(novedades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getById(req, res) {
  try {
    const novedad = NovedadModel.getById(parseInt(req.params.id));
    if (!novedad) return res.status(404).json({ error: 'Novedad no encontrada' });
    res.json(novedad);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function create(req, res) {
  try {
    const { empleado_id, tipo_novedad_id, fecha_inicio } = req.body;
    if (!empleado_id || !tipo_novedad_id || !fecha_inicio) {
      return res.status(400).json({ error: 'empleado_id, tipo_novedad_id y fecha_inicio son requeridos' });
    }
    const id = NovedadModel.create(req.body);
    res.status(201).json({ id, mensaje: 'Novedad creada (pendiente de aprobación)' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function aprobar(req, res) {
  try {
    const novedad = NovedadModel.aprobar(parseInt(req.params.id), req.user.id);
    if (!novedad) return res.status(404).json({ error: 'Novedad no encontrada' });
    res.json({ mensaje: 'Novedad aprobada', novedad });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function rechazar(req, res) {
  try {
    const { motivo } = req.body;
    const novedad = NovedadModel.rechazar(parseInt(req.params.id), req.user.id, motivo);
    if (!novedad) return res.status(404).json({ error: 'Novedad no encontrada' });
    res.json({ mensaje: 'Novedad rechazada', novedad });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getTiposNovedad(req, res) {
  try {
    res.json(NovedadModel.getTiposNovedad());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAll, getById, create, aprobar, rechazar, getTiposNovedad };
