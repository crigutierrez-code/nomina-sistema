const FestivoModel = require('../models/festivo.model');

function getAll(req, res) {
  try {
    res.json(FestivoModel.getAll());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function create(req, res) {
  try {
    const { fecha, nombre } = req.body;
    if (!fecha || !nombre) {
      return res.status(400).json({ error: 'fecha y nombre son requeridos' });
    }
    const id = FestivoModel.create({ fecha, nombre });
    res.status(201).json({ id, mensaje: 'Festivo creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function remove(req, res) {
  try {
    FestivoModel.delete(parseInt(req.params.id));
    res.json({ mensaje: 'Festivo eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAll, create, remove };
