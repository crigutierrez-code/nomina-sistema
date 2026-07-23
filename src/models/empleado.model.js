const db = require('../../database/db');

const EmpleadoModel = {
  getAll({ buscar, tipo_contrato_id, sede_id, activo } = {}) {
    let query = `
      SELECT e.*, tc.nombre as tipo_contrato_nombre, tc.periodicidad, s.nombre as sede_nombre
      FROM empleados e
      JOIN tipos_contrato tc ON e.tipo_contrato_id = tc.id
      LEFT JOIN sedes s ON e.sede_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (activo !== undefined) {
      query += ' AND e.activo = ?';
      params.push(activo);
    } else {
      query += ' AND e.activo = 1';
    }

    if (buscar) {
      query += ' AND (e.nombre LIKE ? OR e.cedula LIKE ? OR e.rol LIKE ?)';
      const term = `%${buscar}%`;
      params.push(term, term, term);
    }

    if (tipo_contrato_id) {
      query += ' AND e.tipo_contrato_id = ?';
      params.push(tipo_contrato_id);
    }

    if (sede_id) {
      query += ' AND e.sede_id = ?';
      params.push(sede_id);
    }

    query += ' ORDER BY e.nombre';
    return db.prepare(query).all(...params);
  },

  getById(id) {
    return db.prepare(`
      SELECT e.*, tc.nombre as tipo_contrato_nombre, tc.periodicidad, s.nombre as sede_nombre
      FROM empleados e
      JOIN tipos_contrato tc ON e.tipo_contrato_id = tc.id
      LEFT JOIN sedes s ON e.sede_id = s.id
      WHERE e.id = ?
    `).get(id);
  },

  create(data) {
    const result = db.prepare(`
      INSERT INTO empleados (nombre, cedula, telefono, email, fecha_nacimiento, fecha_ingreso, tipo_contrato_id, rol, disponibilidad, salario_base, sede_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.nombre, data.cedula, data.telefono, data.email,
      data.fecha_nacimiento, data.fecha_ingreso, data.tipo_contrato_id,
      data.rol, data.disponibilidad, data.salario_base, data.sede_id || 1
    );
    return result.lastInsertRowid;
  },

  update(id, data) {
    const empleado = db.prepare('SELECT * FROM empleados WHERE id = ?').get(id);
    if (!empleado) return null;

    const campos = ['nombre', 'telefono', 'email', 'fecha_nacimiento', 'tipo_contrato_id', 'rol', 'disponibilidad', 'salario_base', 'sede_id'];
    const cambios = [];

    for (const campo of campos) {
      if (data[campo] !== undefined && data[campo] !== empleado[campo]) {
        cambios.push({ campo, anterior: String(empleado[campo]), nuevo: String(data[campo]) });
      }
    }

    db.prepare(`
      UPDATE empleados SET
        nombre = COALESCE(?, nombre),
        telefono = COALESCE(?, telefono),
        email = COALESCE(?, email),
        fecha_nacimiento = COALESCE(?, fecha_nacimiento),
        tipo_contrato_id = COALESCE(?, tipo_contrato_id),
        rol = COALESCE(?, rol),
        disponibilidad = COALESCE(?, disponibilidad),
        salario_base = COALESCE(?, salario_base),
        sede_id = COALESCE(?, sede_id)
      WHERE id = ?
    `).run(
      data.nombre, data.telefono, data.email, data.fecha_nacimiento,
      data.tipo_contrato_id, data.rol, data.disponibilidad,
      data.salario_base, data.sede_id, id
    );

    // Registrar cambios en historial
    const insertHistorial = db.prepare(`
      INSERT INTO historial_empleados (empleado_id, campo, valor_anterior, valor_nuevo, usuario_id, motivo)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const cambio of cambios) {
      insertHistorial.run(id, cambio.campo, cambio.anterior, cambio.nuevo, data.usuario_id, data.motivo || null);
    }

    return this.getById(id);
  },

  deactivate(id) {
    db.prepare('UPDATE empleados SET activo = 0 WHERE id = ?').run(id);
  },

  getHistorial(empleadoId) {
    return db.prepare(`
      SELECT he.*, u.nombre as usuario_nombre
      FROM historial_empleados he
      LEFT JOIN usuarios u ON he.usuario_id = u.id
      WHERE he.empleado_id = ?
      ORDER BY he.fecha_cambio DESC
    `).all(empleadoId);
  },
};

module.exports = EmpleadoModel;
