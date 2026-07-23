const db = require('../../database/db');

const PeriodoModel = {
  getAll({ tipo, estado, sede_id } = {}) {
    let query = 'SELECT * FROM periodos_pago WHERE 1=1';
    const params = [];

    if (tipo) { query += ' AND tipo = ?'; params.push(tipo); }
    if (estado) { query += ' AND estado = ?'; params.push(estado); }
    if (sede_id) { query += ' AND sede_id = ?'; params.push(sede_id); }

    query += ' ORDER BY fecha_inicio DESC';
    return db.prepare(query).all(...params);
  },

  getById(id) {
    return db.prepare('SELECT * FROM periodos_pago WHERE id = ?').get(id);
  },

  create(data) {
    const result = db.prepare(`
      INSERT INTO periodos_pago (tipo, fecha_inicio, fecha_fin, sede_id) VALUES (?, ?, ?, ?)
    `).run(data.tipo, data.fecha_inicio, data.fecha_fin, data.sede_id || 1);
    return result.lastInsertRowid;
  },

  cerrar(id) {
    const periodo = this.getById(id);
    if (!periodo) return null;
    if (periodo.estado !== 'abierto') {
      throw new Error('Solo se pueden cerrar períodos abiertos');
    }
    db.prepare("UPDATE periodos_pago SET estado = 'cerrado' WHERE id = ?").run(id);

    // Generar siguiente período
    const fechaFin = new Date(periodo.fecha_fin + 'T12:00:00');
    let diasPeriodo;
    switch (periodo.tipo) {
      case 'semanal': diasPeriodo = 7; break;
      case 'quincenal': diasPeriodo = 15; break;
      case 'mensual': diasPeriodo = 30; break;
      case 'por_horas': diasPeriodo = 7; break;
      default: diasPeriodo = 15;
    }

    const nuevaInicio = new Date(fechaFin.getTime() + 86400000);
    const nuevaFin = new Date(nuevaInicio.getTime() + (diasPeriodo - 1) * 86400000);

    const nuevoId = this.create({
      tipo: periodo.tipo,
      fecha_inicio: nuevaInicio.toISOString().split('T')[0],
      fecha_fin: nuevaFin.toISOString().split('T')[0],
      sede_id: periodo.sede_id,
    });

    return { cerrado: id, nuevo_periodo: nuevoId };
  },

  liquidar(id) {
    const periodo = this.getById(id);
    if (!periodo) return null;
    if (periodo.estado !== 'cerrado') {
      throw new Error('Solo se pueden liquidar períodos cerrados');
    }
    db.prepare("UPDATE periodos_pago SET estado = 'liquidado' WHERE id = ?").run(id);
    return this.getById(id);
  },
};

module.exports = PeriodoModel;
