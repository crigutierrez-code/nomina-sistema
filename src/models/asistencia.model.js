const db = require('../../database/db');

const AsistenciaModel = {
  calcularHoras(horaEntrada, horaSalida) {
    if (!horaSalida) return { horasTrabajadas: 0, horasNocturnas: 0 };

    const [eH, eM] = horaEntrada.split(':').map(Number);
    const [sH, sM] = horaSalida.split(':').map(Number);

    let entradaMin = eH * 60 + eM;
    let salidaMin = sH * 60 + sM;

    if (salidaMin <= entradaMin) {
      salidaMin += 24 * 60;
    }

    const totalMin = salidaMin - entradaMin;
    const horasTrabajadas = parseFloat((totalMin / 60).toFixed(2));

    // Calcular horas nocturnas (21:00 - 06:00)
    let nocturnasMin = 0;
    const inicioNocturna = 21 * 60;
    const finNocturna = 6 * 60;

    let currentMin = entradaMin;
    const totalSalidaMin = salidaMin;

    while (currentMin < totalSalidaMin) {
      const minDelDia = currentMin % (24 * 60);
      if (minDelDia >= inicioNocturna || minDelDia < finNocturna) {
        nocturnasMin++;
      }
      currentMin++;
    }

    const horasNocturnas = parseFloat((nocturnasMin / 60).toFixed(2));

    return { horasTrabajadas, horasNocturnas };
  },

  getAll({ empleado_id, fecha_inicio, fecha_fin } = {}) {
    let query = `
      SELECT ra.*, e.nombre as empleado_nombre, e.cedula
      FROM registros_asistencia ra
      JOIN empleados e ON ra.empleado_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (empleado_id) {
      query += ' AND ra.empleado_id = ?';
      params.push(empleado_id);
    }
    if (fecha_inicio) {
      query += ' AND ra.fecha >= ?';
      params.push(fecha_inicio);
    }
    if (fecha_fin) {
      query += ' AND ra.fecha <= ?';
      params.push(fecha_fin);
    }

    query += ' ORDER BY ra.fecha DESC, ra.hora_entrada DESC';
    return db.prepare(query).all(...params);
  },

  getById(id) {
    return db.prepare(`
      SELECT ra.*, e.nombre as empleado_nombre
      FROM registros_asistencia ra
      JOIN empleados e ON ra.empleado_id = e.id
      WHERE ra.id = ?
    `).get(id);
  },

  create(data) {
    const { horasTrabajadas, horasNocturnas } = this.calcularHoras(data.hora_entrada, data.hora_salida);

    const result = db.prepare(`
      INSERT INTO registros_asistencia (empleado_id, fecha, hora_entrada, hora_salida, horas_trabajadas, horas_nocturnas, origen_registro, observaciones)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.empleado_id, data.fecha, data.hora_entrada,
      data.hora_salida || null, horasTrabajadas, horasNocturnas,
      data.origen_registro || 'manual', data.observaciones || null
    );
    return result.lastInsertRowid;
  },

  update(id, data) {
    const horas = this.calcularHoras(data.hora_entrada, data.hora_salida);
    db.prepare(`
      UPDATE registros_asistencia SET
        hora_entrada = COALESCE(?, hora_entrada),
        hora_salida = COALESCE(?, hora_salida),
        horas_trabajadas = ?,
        horas_nocturnas = ?,
        observaciones = COALESCE(?, observaciones)
      WHERE id = ?
    `).run(data.hora_entrada, data.hora_salida, horas.horasTrabajadas, horas.horasNocturnas, data.observaciones, id);
    return this.getById(id);
  },

  delete(id) {
    db.prepare('DELETE FROM registros_asistencia WHERE id = ?').run(id);
  },

  getAcumulado(empleadoId, fechaInicio, fechaFin) {
    const result = db.prepare(`
      SELECT
        SUM(horas_trabajadas) as total_horas,
        SUM(horas_nocturnas) as total_nocturnas,
        COUNT(*) as dias_trabajados
      FROM registros_asistencia
      WHERE empleado_id = ? AND fecha >= ? AND fecha <= ?
    `).get(empleadoId, fechaInicio, fechaFin);

    return {
      total_horas: result.total_horas || 0,
      total_nocturnas: result.total_nocturnas || 0,
      dias_trabajados: result.dias_trabajados || 0,
    };
  },

  esFestivo(fecha) {
    const festivo = db.prepare('SELECT id FROM festivos WHERE fecha = ?').get(fecha);
    return !!festivo;
  },

  esDomingo(fecha) {
    const date = new Date(fecha + 'T12:00:00');
    return date.getDay() === 0;
  },

  getHorasDominicalesFestivos(empleadoId, fechaInicio, fechaFin) {
    const registros = db.prepare(`
      SELECT fecha, horas_trabajadas FROM registros_asistencia
      WHERE empleado_id = ? AND fecha >= ? AND fecha <= ?
    `).all(empleadoId, fechaInicio, fechaFin);

    let horasDomFest = 0;
    for (const reg of registros) {
      if (this.esFestivo(reg.fecha) || this.esDomingo(reg.fecha)) {
        horasDomFest += reg.horas_trabajadas || 8;
      }
    }
    return horasDomFest;
  },
};

module.exports = AsistenciaModel;
