const db = require('../../database/db');

const LiquidacionModel = {
  calcular(empleadoId, fechaLiquidacion) {
    const empleado = db.prepare(`
      SELECT e.*, tc.nombre as tipo_contrato_nombre, tc.periodicidad
      FROM empleados e
      JOIN tipos_contrato tc ON e.tipo_contrato_id = tc.id
      WHERE e.id = ?
    `).get(empleadoId);

    if (!empleado) throw new Error('Empleado no encontrado');

    const fechaIngreso = new Date(empleado.fecha_ingreso + 'T12:00:00');
    const fechaLiq = new Date(fechaLiquidacion + 'T12:00:00');
    const diasTrabajados = Math.floor((fechaLiq - fechaIngreso) / 86400000);
    const mesesTrabajados = diasTrabajados / 30;
    const aniosTrabajados = diasTrabajados / 365;

    // Obtener parámetros de prestación vigentes para el tipo de contrato
    const prestaciones = db.prepare(`
      SELECT p.*, tp.nombre as tipo_nombre
      FROM parametros p
      JOIN tipos_parametro tp ON p.tipo_parametro_id = tp.id
      JOIN tipo_contrato_parametro tcp ON tp.id = tcp.tipo_parametro_id
      WHERE tcp.tipo_contrato_id = ?
        AND tp.categoria = 'prestacion'
        AND tcp.activo = 1
        AND p.activo = 1
        AND tp.activo = 1
        AND p.fecha_inicio_vigencia <= ?
        AND (p.fecha_fin_vigencia IS NULL OR p.fecha_fin_vigencia >= ?)
    `).all(empleado.tipo_contrato_id, fechaLiquidacion, empleado.fecha_ingreso);

    const params = {};
    for (const p of prestaciones) {
      params[p.tipo_nombre] = p.valor;
    }

    // Obtener salario base y horas trabajadas en el último año
    const salarioBase = empleado.salario_base || 0;
    const ultimoAnioInicio = new Date(fechaLiq.getTime() - 365 * 86400000).toISOString().split('T')[0];

    const horasUltimoAnio = db.prepare(`
      SELECT COALESCE(SUM(horas_trabajadas), 0) as total
      FROM registros_asistencia
      WHERE empleado_id = ? AND fecha >= ? AND fecha <= ?
    `).get(empleadoId, ultimoAnioInicio, fechaLiquidacion);

    const promedioMensual = horasUltimoAnio.total > 0
      ? salarioBase
      : salarioBase;

    // Calcular cesantías
    const cesantias = params['Cesantías']
      ? parseFloat((promedioMensual * (params['Cesantías'] / 100) * mesesTrabajados).toFixed(0))
      : 0;

    // Calcular intereses de cesantías
    const interesesCesantias = params['Intereses de cesantías']
      ? parseFloat((cesantias * (params['Intereses de cesantías'] / 100) * aniosTrabajados).toFixed(0))
      : 0;

    // Calcular prima de servicios
    const primaServicios = params['Prima de servicios']
      ? parseFloat((promedioMensual * (params['Prima de servicios'] / 100) * (mesesTrabajados / 12)).toFixed(0))
      : 0;

    // Calcular vacaciones proporcionales
    const vacaciones = params['Vacaciones']
      ? parseFloat((promedioMensual * (params['Vacaciones'] / 100) * (mesesTrabajados / 12)).toFixed(0))
      : 0;

    const total = cesantias + interesesCesantias + primaServicios + vacaciones;

    return {
      empleado: {
        id: empleado.id,
        nombre: empleado.nombre,
        cedula: empleado.cedula,
        fecha_ingreso: empleado.fecha_ingreso,
        tipo_contrato: empleado.tipo_contrato_nombre,
      },
      fecha_liquidacion: fechaLiquidacion,
      dias_trabajados: diasTrabajados,
      meses_trabajados: parseFloat(mesesTrabajados.toFixed(2)),
      cesantias,
      intereses_cesantias: interesesCesantias,
      prima_servicios: primaServicios,
      vacaciones,
      total,
      parametros_aplicados: params,
    };
  },

  guardar(calculo, usuarioId) {
    const result = db.prepare(`
      INSERT INTO liquidaciones (empleado_id, fecha_liquidacion, cesantias, intereses_cesantias, prima_servicios, vacaciones, total, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'borrador')
    `).run(
      calculo.empleado.id,
      calculo.fecha_liquidacion,
      calculo.cesantias,
      calculo.intereses_cesantias,
      calculo.prima_servicios,
      calculo.vacaciones,
      calculo.total
    );

    const liquidacionId = result.lastInsertRowid;

    // Insertar detalle
    const insertDetalle = db.prepare(`
      INSERT INTO detalle_liquidacion (liquidacion_id, concepto, valor) VALUES (?, ?, ?)
    `);

    const conceptos = [
      ['Cesantías', calculo.cesantias],
      ['Intereses de cesantías', calculo.intereses_cesantias],
      ['Prima de servicios', calculo.prima_servicios],
      ['Vacaciones', calculo.vacaciones],
    ];

    db.transaction(() => {
      for (const [concepto, valor] of conceptos) {
        if (valor > 0) insertDetalle.run(liquidacionId, concepto, valor);
      }
    })();

    return liquidacionId;
  },

  aprobar(id, usuarioId) {
    db.prepare(`
      UPDATE liquidaciones SET estado = 'aprobada' WHERE id = ?
    `).run(id);
  },

  getAll({ empleado_id, estado } = {}) {
    let query = `
      SELECT l.*, e.nombre as empleado_nombre, e.cedula
      FROM liquidaciones l
      JOIN empleados e ON l.empleado_id = e.id
      WHERE 1=1
    `;
    const params = [];
    if (empleado_id) { query += ' AND l.empleado_id = ?'; params.push(empleado_id); }
    if (estado) { query += ' AND l.estado = ?'; params.push(estado); }
    query += ' ORDER BY l.fecha_liquidacion DESC';
    return db.prepare(query).all(...params);
  },

  getDetalle(liquidacionId) {
    return db.prepare('SELECT * FROM detalle_liquidacion WHERE liquidacion_id = ?').all(liquidacionId);
  },
};

module.exports = LiquidacionModel;
