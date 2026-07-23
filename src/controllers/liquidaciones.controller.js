const LiquidacionModel = require('../models/liquidacion.model');

function calcular(req, res) {
  try {
    const { empleado_id, fecha_liquidacion } = req.body;
    if (!empleado_id || !fecha_liquidacion) {
      return res.status(400).json({ error: 'empleado_id y fecha_liquidacion son requeridos' });
    }
    const calculo = LiquidacionModel.calcular(parseInt(empleado_id), fecha_liquidacion);
    res.json(calculo);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function calcularYGuardar(req, res) {
  try {
    const { empleado_id, fecha_liquidacion } = req.body;
    if (!empleado_id || !fecha_liquidacion) {
      return res.status(400).json({ error: 'empleado_id y fecha_liquidacion son requeridos' });
    }
    const calculo = LiquidacionModel.calcular(parseInt(empleado_id), fecha_liquidacion);
    const id = LiquidacionModel.guardar(calculo, req.user.id);
    res.status(201).json({ id, calculo, mensaje: 'Liquidación calculada y guardada (borrador)' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function getAll(req, res) {
  try {
    const { empleado_id, estado } = req.query;
    const liquidaciones = LiquidacionModel.getAll({
      empleado_id: empleado_id ? parseInt(empleado_id) : undefined,
      estado,
    });
    res.json(liquidaciones);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getDetalle(req, res) {
  try {
    const detalle = LiquidacionModel.getDetalle(parseInt(req.params.id));
    res.json(detalle);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function aprobar(req, res) {
  try {
    LiquidacionModel.aprobar(parseInt(req.params.id), req.user.id);
    res.json({ mensaje: 'Liquidación aprobada' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { calcular, calcularYGuardar, getAll, getDetalle, aprobar };
