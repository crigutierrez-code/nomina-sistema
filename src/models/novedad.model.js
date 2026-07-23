const db = require('../../database/db');

const NovedadModel = {
  getAll({ empleado_id, estado, tipo_novedad_id } = {}) {
    let query = `
      SELECT n.*, e.nombre as empleado_nombre, e.cedula,
             tn.nombre as tipo_novedad_nombre, u.nombre as aprobado_por_nombre
      FROM novedades n
      JOIN empleados e ON n.empleado_id = e.id
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      LEFT JOIN usuarios u ON n.aprobado_por = u.id
      WHERE 1=1
    `;
    const params = [];

    if (empleado_id) { query += ' AND n.empleado_id = ?'; params.push(empleado_id); }
    if (estado) { query += ' AND n.estado = ?'; params.push(estado); }
    if (tipo_novedad_id) { query += ' AND n.tipo_novedad_id = ?'; params.push(tipo_novedad_id); }

    query += ' ORDER BY n.created_at DESC';
    return db.prepare(query).all(...params);
  },

  getById(id) {
    return db.prepare(`
      SELECT n.*, e.nombre as empleado_nombre, tn.nombre as tipo_novedad_nombre
      FROM novedades n
      JOIN empleados e ON n.empleado_id = e.id
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      WHERE n.id = ?
    `).get(id);
  },

  create(data) {
    const dias = data.fecha_inicio && data.fecha_fin
      ? Math.ceil((new Date(data.fecha_fin) - new Date(data.fecha_inicio)) / 86400000) + 1
      : data.dias || 1;

    const result = db.prepare(`
      INSERT INTO novedades (empleado_id, tipo_novedad_id, fecha_inicio, fecha_fin, dias, valor_descuento, descripcion, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente')
    `).run(data.empleado_id, data.tipo_novedad_id, data.fecha_inicio, data.fecha_fin || null, dias, data.valor_descuento || 0, data.descripcion || null);
    return result.lastInsertRowid;
  },

  aprobar(id, usuario_id) {
    db.prepare(`
      UPDATE novedades SET estado = 'aprobada', aprobado_por = ?, fecha_aprobacion = datetime('now') WHERE id = ?
    `).run(usuario_id, id);
    return this.getById(id);
  },

  rechazar(id, usuario_id, motivo) {
    db.prepare(`
      UPDATE novedades SET estado = 'rechazada', aprobado_por = ?, fecha_aprobacion = datetime('now'), motivo_rechazo = ? WHERE id = ?
    `).run(usuario_id, motivo || null, id);
    return this.getById(id);
  },

  getTiposNovedad() {
    return db.prepare('SELECT * FROM tipos_novedad WHERE activo = 1').all();
  },

  getAprobadasPorPeriodo(empleadoId, fechaInicio, fechaFin) {
    return db.prepare(`
      SELECT n.*, tn.nombre as tipo_novedad_nombre, tn.genera_descuento
      FROM novedades n
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      WHERE n.empleado_id = ? AND n.estado = 'aprobada'
        AND n.fecha_inicio <= ? AND (n.fecha_fin IS NULL OR n.fecha_fin >= ?)
    `).all(empleadoId, fechaFin, fechaInicio);
  },
};

module.exports = NovedadModel;
