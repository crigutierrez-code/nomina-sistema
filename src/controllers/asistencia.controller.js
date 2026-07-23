const AsistenciaModel = require('../models/asistencia.model');

function getAll(req, res) {
  try {
    const { empleado_id, fecha_inicio, fecha_fin } = req.query;
    const registros = AsistenciaModel.getAll({
      empleado_id: empleado_id ? parseInt(empleado_id) : undefined,
      fecha_inicio,
      fecha_fin,
    });
    res.json(registros);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function create(req, res) {
  try {
    const { empleado_id, fecha, hora_entrada } = req.body;
    if (!empleado_id || !fecha || !hora_entrada) {
      return res.status(400).json({ error: 'empleado_id, fecha y hora_entrada son requeridos' });
    }
    const id = AsistenciaModel.create(req.body);
    res.status(201).json({ id, mensaje: 'Registro de asistencia creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function update(req, res) {
  try {
    const registro = AsistenciaModel.update(parseInt(req.params.id), req.body);
    if (!registro) {
      return res.status(404).json({ error: 'Registro no encontrado' });
    }
    res.json(registro);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function remove(req, res) {
  try {
    AsistenciaModel.delete(parseInt(req.params.id));
    res.json({ mensaje: 'Registro eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getAcumulado(req, res) {
  try {
    const { empleado_id, fecha_inicio, fecha_fin } = req.query;
    if (!empleado_id || !fecha_inicio || !fecha_fin) {
      return res.status(400).json({ error: 'empleado_id, fecha_inicio y fecha_fin son requeridos' });
    }
    const acumulado = AsistenciaModel.getAcumulado(parseInt(empleado_id), fecha_inicio, fecha_fin);
    res.json(acumulado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAll, create, update, remove, getAcumulado };
