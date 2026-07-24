const db = require('../../database/db');

const ParametroModel = {
  getAllTiposParametro() {
    return db.prepare('SELECT * FROM tipos_parametro WHERE activo = 1 ORDER BY categoria, nombre').all();
  },

  createTipoParametro({ nombre, categoria, tipo_valor, descripcion }) {
    const result = db.prepare('INSERT INTO tipos_parametro (nombre, categoria, tipo_valor, descripcion) VALUES (?, ?, ?, ?)').run(nombre, categoria, tipo_valor, descripcion);
    return result.lastInsertRowid;
  },

  getParametrosActivos(fecha, tipoContratoId) {
    let query = `
      SELECT p.*, tp.nombre as tipo_nombre, tp.categoria, tp.tipo_valor, tp.descripcion as tipo_descripcion
      FROM parametros p
      JOIN tipos_parametro tp ON p.tipo_parametro_id = tp.id
      WHERE p.activo = 1
        AND tp.activo = 1
        AND p.fecha_inicio_vigencia <= ?
        AND (p.fecha_fin_vigencia IS NULL OR p.fecha_fin_vigencia >= ?)
    `;
    const params = [fecha, fecha];

    if (tipoContratoId) {
      query += ` AND tp.id IN (
        SELECT tipo_parametro_id FROM tipo_contrato_parametro
        WHERE tipo_contrato_id = ? AND activo = 1
      )`;
      params.push(tipoContratoId);
    }

    query += ' ORDER BY tp.categoria, tp.nombre';
    return db.prepare(query).all(...params);
  },

  getParametroVigente(tipoParametroId, fecha) {
    return db.prepare(`
      SELECT p.*, tp.nombre as tipo_nombre, tp.categoria, tp.tipo_valor
      FROM parametros p
      JOIN tipos_parametro tp ON p.tipo_parametro_id = tp.id
      WHERE p.tipo_parametro_id = ?
        AND p.activo = 1
        AND p.fecha_inicio_vigencia <= ?
        AND (p.fecha_fin_vigencia IS NULL OR p.fecha_fin_vigencia >= ?)
      ORDER BY p.fecha_inicio_vigencia DESC
      LIMIT 1
    `).get(tipoParametroId, fecha, fecha);
  },

  crearParametro({ tipo_parametro_id, valor, fecha_inicio_vigencia, motivo, usuario_id }) {
    const result = db.prepare(`
      INSERT INTO parametros (tipo_parametro_id, valor, fecha_inicio_vigencia, activo, usuario_id, motivo)
      VALUES (?, ?, ?, 1, ?, ?)
    `).run(tipo_parametro_id, valor, fecha_inicio_vigencia, usuario_id, motivo);
    return result.lastInsertRowid;
  },

  cerrarParametro(parametroId, fechaFin, usuario_id) {
    const actual = db.prepare('SELECT * FROM parametros WHERE id = ?').get(parametroId);
    if (!actual) return null;

    db.prepare('UPDATE parametros SET fecha_fin_vigencia = ?, activo = 0 WHERE id = ?').run(fechaFin, parametroId);

    // Registrar en historial
    db.prepare(`
      INSERT INTO historial_parametros (parametro_id, tipo_parametro_id, valor_anterior, valor_nuevo, usuario_id, motivo)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(parametroId, actual.tipo_parametro_id, actual.valor, actual.valor, usuario_id, `Cerrado el ${fechaFin}`);

    return actual;
  },

  actualizarParametro({ tipo_parametro_id, valor, fecha_inicio_vigencia, motivo, usuario_id }) {
    // Verificar si ya existe un parámetro activo que se solape con la nueva vigencia
    const solapado = db.prepare(`
      SELECT id, valor, fecha_inicio_vigencia FROM parametros
      WHERE tipo_parametro_id = ? AND activo = 1
        AND fecha_fin_vigencia IS NULL
        AND fecha_inicio_vigencia >= ?
      LIMIT 1
    `).get(tipo_parametro_id, fecha_inicio_vigencia);

    if (solapado) {
      throw new Error(`Ya existe un parámetro vigente desde ${solapado.fecha_inicio_vigencia} (valor: ${solapado.valor}). Cierra primero ese período antes de crear uno nuevo.`);
    }

    // Cerrar el vigente actual
    const vigente = db.prepare(`
      SELECT id FROM parametros
      WHERE tipo_parametro_id = ? AND activo = 1
        AND fecha_fin_vigencia IS NULL
      ORDER BY fecha_inicio_vigencia DESC LIMIT 1
    `).get(tipo_parametro_id);

    if (vigente) {
      const fechaCierre = new Date(new Date(fecha_inicio_vigencia).getTime() - 86400000).toISOString().split('T')[0];
      this.cerrarParametro(vigente.id, fechaCierre, usuario_id);
    }

    // Crear el nuevo
    return this.crearParametro({ tipo_parametro_id, valor, fecha_inicio_vigencia, motivo, usuario_id });
  },

  getHistorial(tipoParametroId) {
    let query = `
      SELECT hp.*, tp.nombre as tipo_nombre, u.nombre as usuario_nombre
      FROM historial_parametros hp
      JOIN tipos_parametro tp ON hp.tipo_parametro_id = tp.id
      LEFT JOIN usuarios u ON hp.usuario_id = u.id
    `;
    const params = [];
    if (tipoParametroId) {
      query += ' WHERE hp.tipo_parametro_id = ?';
      params.push(tipoParametroId);
    }
    query += ' ORDER BY hp.fecha_cambio DESC';
    return db.prepare(query).all(...params);
  },

  getTiposContrato() {
    return db.prepare('SELECT * FROM tipos_contrato WHERE activo = 1').all();
  },

  getParametrosContrato(tipoContratoId) {
    return db.prepare(`
      SELECT tp.* FROM tipos_parametro tp
      JOIN tipo_contrato_parametro tcp ON tp.id = tcp.tipo_parametro_id
      WHERE tcp.tipo_contrato_id = ? AND tcp.activo = 1 AND tp.activo = 1
      ORDER BY tp.categoria, tp.nombre
    `).all(tipoContratoId);
  },

  vincularParametroContrato(tipoContratoId, tipoParametroId) {
    db.prepare(`
      INSERT OR IGNORE INTO tipo_contrato_parametro (tipo_contrato_id, tipo_parametro_id) VALUES (?, ?)
    `).run(tipoContratoId, tipoParametroId);
  },

  desvincularParametroContrato(tipoContratoId, tipoParametroId) {
    db.prepare(`
      UPDATE tipo_contrato_parametro SET activo = 0 WHERE tipo_contrato_id = ? AND tipo_parametro_id = ?
    `).run(tipoContratoId, tipoParametroId);
  },
};

module.exports = ParametroModel;
