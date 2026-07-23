const EmpleadoModel = require('../models/empleado.model');

function getAll(req, res) {
  try {
    const { buscar, tipo_contrato_id, sede_id, activo } = req.query;
    const empleados = EmpleadoModel.getAll({
      buscar,
      tipo_contrato_id: tipo_contrato_id ? parseInt(tipo_contrato_id) : undefined,
      sede_id: sede_id ? parseInt(sede_id) : undefined,
      activo: activo !== undefined ? parseInt(activo) : undefined,
    });
    res.json(empleados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getById(req, res) {
  try {
    const empleado = EmpleadoModel.getById(parseInt(req.params.id));
    if (!empleado) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }
    res.json(empleado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function create(req, res) {
  try {
    const { nombre, cedula, fecha_ingreso, tipo_contrato_id, rol } = req.body;
    if (!nombre || !cedula || !fecha_ingreso || !tipo_contrato_id || !rol) {
      return res.status(400).json({ error: 'nombre, cedula, fecha_ingreso, tipo_contrato_id y rol son requeridos' });
    }

    const existing = EmpleadoModel.getAll({ buscar: cedula });
    if (existing.some(e => e.cedula === cedula)) {
      return res.status(409).json({ error: 'Ya existe un empleado con esa cédula' });
    }

    const id = EmpleadoModel.create(req.body);
    res.status(201).json({ id, mensaje: 'Empleado creado exitosamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function update(req, res) {
  try {
    const empleado = EmpleadoModel.update(parseInt(req.params.id), {
      ...req.body,
      usuario_id: req.user.id,
    });
    if (!empleado) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }
    res.json(empleado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function deactivate(req, res) {
  try {
    EmpleadoModel.deactivate(parseInt(req.params.id));
    res.json({ mensaje: 'Empleado desactivado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getHistorial(req, res) {
  try {
    const historial = EmpleadoModel.getHistorial(parseInt(req.params.id));
    res.json(historial);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAll, getById, create, update, deactivate, getHistorial };
