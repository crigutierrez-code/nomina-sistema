const NominaEngine = require('../engine/nomina.engine');

function calcular(req, res) {
  try {
    const { empleado_id, periodo_id } = req.body;
    if (!empleado_id || !periodo_id) {
      return res.status(400).json({ error: 'empleado_id y periodo_id son requeridos' });
    }
    const calculo = NominaEngine.calcularNomina(parseInt(empleado_id), parseInt(periodo_id));
    res.json(calculo);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function calcularYGuardar(req, res) {
  try {
    const { empleado_id, periodo_id } = req.body;
    if (!empleado_id || !periodo_id) {
      return res.status(400).json({ error: 'empleado_id y periodo_id son requeridos' });
    }
    const calculo = NominaEngine.calcularNomina(parseInt(empleado_id), parseInt(periodo_id));
    const nominaId = NominaEngine.guardarNomina(calculo, req.user.id);
    res.status(201).json({ id: nominaId, calculo, mensaje: 'Nómina calculada y guardada (borrador)' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function calcularPeriodo(req, res) {
  try {
    const { periodo_id } = req.params;
    const resultados = NominaEngine.calcularPeriodo(parseInt(periodo_id));
    res.json(resultados);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

function aprobar(req, res) {
  try {
    NominaEngine.aprobar(parseInt(req.params.id), req.user.id);
    res.json({ mensaje: 'Nómina aprobada' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getPorPeriodo(req, res) {
  try {
    const nomina = NominaEngine.getNominaPorPeriodo(parseInt(req.params.periodo_id));
    res.json(nomina);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getDetalle(req, res) {
  try {
    const detalle = NominaEngine.getDetalleNomina(parseInt(req.params.id));
    res.json(detalle);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { calcular, calcularYGuardar, calcularPeriodo, aprobar, getPorPeriodo, getDetalle };
