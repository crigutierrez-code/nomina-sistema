const ParametroModel = require('../models/parametro.model');

function getAllTiposParametro(req, res) {
  try {
    const tipos = ParametroModel.getAllTiposParametro();
    res.json(tipos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function createTipoParametro(req, res) {
  try {
    const { nombre, categoria, tipo_valor, descripcion } = req.body;
    if (!nombre || !categoria || !tipo_valor) {
      return res.status(400).json({ error: 'nombre, categoria y tipo_valor son requeridos' });
    }
    const id = ParametroModel.createTipoParametro({ nombre, categoria, tipo_valor, descripcion });
    res.status(201).json({ id, nombre, categoria, tipo_valor });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getParametrosActivos(req, res) {
  try {
    const { fecha, tipo_contrato_id } = req.query;
    const fechaConsulta = fecha || new Date().toISOString().split('T')[0];
    const parametros = ParametroModel.getParametrosActivos(fechaConsulta, tipo_contrato_id);
    res.json(parametros);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getParametroVigente(req, res) {
  try {
    const { tipo_parametro_id } = req.params;
    const fecha = req.query.fecha || new Date().toISOString().split('T')[0];
    const param = ParametroModel.getParametroVigente(parseInt(tipo_parametro_id), fecha);
    if (!param) {
      return res.status(404).json({ error: 'Parámetro no encontrado o sin vigencia' });
    }
    res.json(param);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function actualizarParametro(req, res) {
  try {
    const { tipo_parametro_id, valor, fecha_inicio_vigencia, motivo } = req.body;
    if (!tipo_parametro_id || valor === undefined || !fecha_inicio_vigencia) {
      return res.status(400).json({ error: 'tipo_parametro_id, valor y fecha_inicio_vigencia son requeridos' });
    }
    const id = ParametroModel.actualizarParametro({
      tipo_parametro_id,
      valor,
      fecha_inicio_vigencia,
      motivo,
      usuario_id: req.user.id,
    });
    res.json({ id, mensaje: 'Parámetro actualizado. El anterior fue cerrado.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getHistorial(req, res) {
  try {
    const { tipo_parametro_id } = req.query;
    const historial = ParametroModel.getHistorial(tipo_parametro_id ? parseInt(tipo_parametro_id) : null);
    res.json(historial);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getTiposContrato(req, res) {
  try {
    const tipos = ParametroModel.getTiposContrato();
    res.json(tipos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getParametrosContrato(req, res) {
  try {
    const { tipo_contrato_id } = req.params;
    const params = ParametroModel.getParametrosContrato(parseInt(tipo_contrato_id));
    res.json(params);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function vincularParametroContrato(req, res) {
  try {
    const { tipo_contrato_id, tipo_parametro_id } = req.body;
    if (!tipo_contrato_id || !tipo_parametro_id) {
      return res.status(400).json({ error: 'tipo_contrato_id y tipo_parametro_id son requeridos' });
    }
    ParametroModel.vincularParametroContrato(tipo_contrato_id, tipo_parametro_id);
    res.json({ mensaje: 'Parámetro vinculado al tipo de contrato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function desvincularParametroContrato(req, res) {
  try {
    const { tipo_contrato_id, tipo_parametro_id } = req.body;
    if (!tipo_contrato_id || !tipo_parametro_id) {
      return res.status(400).json({ error: 'tipo_contrato_id y tipo_parametro_id son requeridos' });
    }
    ParametroModel.desvincularParametroContrato(tipo_contrato_id, tipo_parametro_id);
    res.json({ mensaje: 'Parámetro desvinculado del tipo de contrato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getAllTiposParametro,
  createTipoParametro,
  getParametrosActivos,
  getParametroVigente,
  actualizarParametro,
  getHistorial,
  getTiposContrato,
  getParametrosContrato,
  vincularParametroContrato,
  desvincularParametroContrato,
};
