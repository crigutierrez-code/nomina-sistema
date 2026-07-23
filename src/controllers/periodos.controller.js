const PeriodoModel = require('../models/periodo.model');

function getAll(req, res) {
  try {
    const { tipo, estado, sede_id } = req.query;
    const periodos = PeriodoModel.getAll({
      tipo, estado, sede_id: sede_id ? parseInt(sede_id) : undefined,
    });
    res.json(periodos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getById(req, res) {
  try {
    const periodo = PeriodoModel.getById(parseInt(req.params.id));
    if (!periodo) return res.status(404).json({ error: 'Período no encontrado' });
    res.json(periodo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function create(req, res) {
  try {
    const { tipo, fecha_inicio, fecha_fin } = req.body;
    if (!tipo || !fecha_inicio || !fecha_fin) {
      return res.status(400).json({ error: 'tipo, fecha_inicio y fecha_fin son requeridos' });
    }
    const id = PeriodoModel.create(req.body);
    res.status(201).json({ id, mensaje: 'Período creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function cerrar(req, res) {
  try {
    const resultado = PeriodoModel.cerrar(parseInt(req.params.id));
    if (!resultado) return res.status(404).json({ error: 'Período no encontrado' });
    res.json({ mensaje: 'Período cerrado', ...resultado });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function liquidar(req, res) {
  try {
    const periodo = PeriodoModel.liquidar(parseInt(req.params.id));
    if (!periodo) return res.status(404).json({ error: 'Período no encontrado' });
    res.json({ mensaje: 'Período liquidado', periodo });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = { getAll, getById, create, cerrar, liquidar };
