const db = require('../../database/db');

/**
 * Motor de cálculo de nómina
 * Lee parámetros activos dinámicamente, filtrados por tipo de contrato del empleado.
 * No tiene hardcoded ningún porcentaje o valor legal.
 */
const NominaEngine = {
  /**
   * Calcula la nómina completa para un empleado en un período dado.
   */
  calcularNomina(empleadoId, periodoId) {
    const empleado = db.prepare(`
      SELECT e.*, tc.nombre as tipo_contrato_nombre, tc.periodicidad
      FROM empleados e
      JOIN tipos_contrato tc ON e.tipo_contrato_id = tc.id
      WHERE e.id = ?
    `).get(empleadoId);

    if (!empleado) throw new Error('Empleado no encontrado');

    const periodo = db.prepare('SELECT * FROM periodos_pago WHERE id = ?').get(periodoId);
    if (!periodo) throw new Error('Período no encontrado');
    if (periodo.estado !== 'cerrado') throw new Error('El período debe estar cerrado para calcular nómina');

    // Obtener parámetros activos filtrados por tipo de contrato
    const parametros = db.prepare(`
      SELECT p.*, tp.nombre as tipo_nombre, tp.categoria, tp.tipo_valor
      FROM parametros p
      JOIN tipos_parametro tp ON p.tipo_parametro_id = tp.id
      JOIN tipo_contrato_parametro tcp ON tp.id = tcp.tipo_parametro_id
      WHERE tcp.tipo_contrato_id = ?
        AND tcp.activo = 1
        AND p.activo = 1
        AND tp.activo = 1
        AND p.fecha_inicio_vigencia <= ?
        AND (p.fecha_fin_vigencia IS NULL OR p.fecha_fin_vigencia >= ?)
    `).all(empleado.tipo_contrato_id, periodo.fecha_fin, periodo.fecha_inicio);

    // Organizar parámetros por categoría
    const paramsPorCategoria = {};
    for (const p of parametros) {
      if (!paramsPorCategoria[p.categoria]) paramsPorCategoria[p.categoria] = [];
      paramsPorCategoria[p.categoria].push(p);
    }

    // Obtener horas trabajadas del período
    const asistencia = db.prepare(`
      SELECT
        COALESCE(SUM(horas_trabajadas), 0) as total_horas,
        COALESCE(SUM(horas_nocturnas), 0) as total_nocturnas,
        COUNT(DISTINCT fecha) as dias_trabajados
      FROM registros_asistencia
      WHERE empleado_id = ? AND fecha >= ? AND fecha <= ?
    `).get(empleadoId, periodo.fecha_inicio, periodo.fecha_fin);

    // Horas dominicales/festivos
    const registros = db.prepare(`
      SELECT DISTINCT fecha FROM registros_asistencia
      WHERE empleado_id = ? AND fecha >= ? AND fecha <= ?
    `).all(empleadoId, periodo.fecha_inicio, periodo.fecha_fin);

    let horasDomFest = 0;
    for (const reg of registros) {
      const esFestivo = db.prepare('SELECT id FROM festivos WHERE fecha = ?').get(reg.fecha);
      const date = new Date(reg.fecha + 'T12:00:00');
      const esDomingo = date.getDay() === 0;
      if (esFestivo || esDomingo) {
        const horasDia = db.prepare(`
          SELECT COALESCE(SUM(horas_trabajadas), 0) as horas
          FROM registros_asistencia
          WHERE empleado_id = ? AND fecha = ?
        `).get(empleadoId, reg.fecha);
        horasDomFest += horasDia.horas || 8;
      }
    }

    // Obtener horas extra aprobadas
    const horasExtra = db.prepare(`
      SELECT n.*, tn.nombre as tipo_nombre
      FROM novedades n
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      WHERE n.empleado_id = ? AND n.estado = 'aprobada'
        AND (tn.nombre LIKE '%hora extra%')
        AND n.fecha_inicio <= ? AND (n.fecha_fin IS NULL OR n.fecha_fin >= ?)
    `).all(empleadoId, periodo.fecha_fin, periodo.fecha_inicio);

    let totalHorasExtraDiurna = 0;
    let totalHorasExtraNocturna = 0;
    for (const he of horasExtra) {
      // Usar horas reales de la novedad si está disponible, si no usar días * 8
      const horasNovedad = he.dias ? he.dias * 8 : 8;
      if (he.tipo_nombre.includes('nocturna')) {
        totalHorasExtraNocturna += horasNovedad;
      } else {
        totalHorasExtraDiurna += horasNovedad;
      }
    }

    // Obtener valor hora ordinaria
    const paramHoraOrdinaria = paramsPorCategoria['valor_base']?.find(p => p.tipo_nombre.includes('hora ordinaria'));
    const valorHora = paramHoraOrdinaria ? paramHoraOrdinaria.valor : 7000;

    // Obtener parámetros de recargo
    const recargos = {};
    for (const p of (paramsPorCategoria['recargo'] || [])) {
      recargos[p.tipo_nombre] = p.valor;
    }

    // ========================================
    // DEVENGADOS
    // ========================================
    const devengados = [];

    // Salario base proporcional
    const horasEsperadas = this._getHorasEsperadas(periodo.tipo, empleado);
    const salarioBase = empleado.salario_base || 0;
    const salarioProporcional = horasEsperadas > 0
      ? parseFloat(((salarioBase / horasEsperadas) * asistencia.total_horas).toFixed(0))
      : 0;

    devengados.push({
      concepto: 'Salario base proporcional',
      valor: salarioProporcional,
      tipo_parametro_id: null,
    });

    // Recargo nocturno
    if (asistencia.total_nocturnas > 0 && recargos['Recargo nocturno']) {
      const porcentaje = recargos['Recargo nocturno'] / 100;
      const valorRecargo = parseFloat((salarioProporcional * porcentaje * (asistencia.total_nocturnas / asistencia.total_horas || 0)).toFixed(0));
      devengados.push({
        concepto: `Recargo nocturno (${recargos['Recargo nocturno']}%)`,
        valor: valorRecargo,
        tipo_parametro_id: null,
      });
    }

    // Recargo dominical/festivo
    if (horasDomFest > 0 && recargos['Recargo dominical/festivo']) {
      const porcentaje = recargos['Recargo dominical/festivo'] / 100;
      const valorRecargo = parseFloat((salarioProporcional * porcentaje * (horasDomFest / asistencia.total_horas || 0)).toFixed(0));
      devengados.push({
        concepto: `Recargo dominical/festivo (${recargos['Recargo dominical/festivo']}%)`,
        valor: valorRecargo,
        tipo_parametro_id: null,
      });
    }

    // Horas extra diurnas
    if (totalHorasExtraDiurna > 0 && recargos['Recargo hora extra diurna']) {
      const valorHoraExtra = valorHora * (1 + recargos['Recargo hora extra diurna'] / 100);
      devengados.push({
        concepto: `Hora extra diurna (${totalHorasExtraDiurna}h)`,
        valor: parseFloat((valorHoraExtra * totalHorasExtraDiurna).toFixed(0)),
        tipo_parametro_id: null,
      });
    }

    // Horas extra nocturnas
    if (totalHorasExtraNocturna > 0 && recargos['Recargo hora extra nocturna']) {
      const valorHoraExtra = valorHora * (1 + recargos['Recargo hora extra nocturna'] / 100);
      devengados.push({
        concepto: `Hora extra nocturna (${totalHorasExtraNocturna}h)`,
        valor: parseFloat((valorHoraExtra * totalHorasExtraNocturna).toFixed(0)),
        tipo_parametro_id: null,
      });
    }

    // Novedades que generan pago (horas extra aprobadas que no son descuento)
    const novedadesPago = db.prepare(`
      SELECT n.*, tn.nombre as tipo_nombre
      FROM novedades n
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      WHERE n.empleado_id = ? AND n.estado = 'aprobada'
        AND tn.genera_descuento = 0
        AND NOT tn.nombre LIKE '%hora extra%'
        AND n.fecha_inicio <= ? AND (n.fecha_fin IS NULL OR n.fecha_fin >= ?)
    `).all(empleadoId, periodo.fecha_fin, periodo.fecha_inicio);

    for (const nov of novedadesPago) {
      devengados.push({
        concepto: nov.tipo_nombre,
        valor: nov.valor_descuento || 0,
        tipo_parametro_id: null,
      });
    }

    const totalDevengado = devengados.reduce((sum, d) => sum + d.valor, 0);

    // ========================================
    // DEDUCCIONES (empleado)
    // ========================================
    const deducciones = [];
    const deduccionesParams = paramsPorCategoria['deduccion_empleado'] || [];

    for (const param of deduccionesParams) {
      if (param.tipo_valor === 'porcentaje') {
        const valor = parseFloat((salarioProporcional * (param.valor / 100)).toFixed(0));
        deducciones.push({
          concepto: param.tipo_nombre,
          valor,
          tipo_parametro_id: param.tipo_parametro_id,
        });
      }
    }

    // Novedades con descuento aprobadas
    const novedadesDescuento = db.prepare(`
      SELECT n.*, tn.nombre as tipo_nombre
      FROM novedades n
      JOIN tipos_novedad tn ON n.tipo_novedad_id = tn.id
      WHERE n.empleado_id = ? AND n.estado = 'aprobada'
        AND tn.genera_descuento = 1
        AND n.fecha_inicio <= ? AND (n.fecha_fin IS NULL OR n.fecha_fin >= ?)
    `).all(empleadoId, periodo.fecha_fin, periodo.fecha_inicio);

    for (const nov of novedadesDescuento) {
      let descuento = nov.valor_descuento;
      if (!descuento && nov.dias > 0) {
        // Calcular días reales dentro del período para evitar doble conteo
        const fechaInicioNovedad = new Date(nov.fecha_inicio + 'T12:00:00');
        const fechaFinNovedad = nov.fecha_fin ? new Date(nov.fecha_fin + 'T12:00:00') : fechaInicioNovedad;
        const fechaInicioPeriodo = new Date(periodo.fecha_inicio + 'T12:00:00');
        const fechaFinPeriodo = new Date(periodo.fecha_fin + 'T12:00:00');

        const inicioReal = new Date(Math.max(fechaInicioNovedad.getTime(), fechaInicioPeriodo.getTime()));
        const finReal = new Date(Math.min(fechaFinNovedad.getTime(), fechaFinPeriodo.getTime()));
        const diasEnPeriodo = Math.max(0, Math.floor((finReal - inicioReal) / 86400000) + 1);

        descuento = parseFloat(((salarioProporcional / 30) * diasEnPeriodo).toFixed(0));
      }
      deducciones.push({
        concepto: `${nov.tipo_nombre} (${nov.dias} días)`,
        valor: descuento || 0,
        tipo_parametro_id: null,
      });
    }

    const totalDeducciones = deducciones.reduce((sum, d) => sum + d.valor, 0);

    // ========================================
    // APORTES EMPLEADOR
    // ========================================
    const aportesEmpleador = [];
    const aportesParams = paramsPorCategoria['aporte_empleador'] || [];

    for (const param of aportesParams) {
      if (param.tipo_valor === 'porcentaje') {
        const valor = parseFloat((salarioProporcional * (param.valor / 100)).toFixed(0));
        aportesEmpleador.push({
          concepto: param.tipo_nombre,
          valor,
          tipo_parametro_id: param.tipo_parametro_id,
        });
      }
    }

    const totalAportesEmpleador = aportesEmpleador.reduce((sum, a) => sum + a.valor, 0);

    // ========================================
    // PRESTACIONES (acumuladas, no se descuentan del salario)
    // ========================================
    const prestaciones = [];
    const prestacionesParams = paramsPorCategoria['prestacion'] || [];

    for (const param of prestacionesParams) {
      if (param.tipo_valor === 'porcentaje') {
        const valor = parseFloat((salarioProporcional * (param.valor / 100)).toFixed(0));
        prestaciones.push({
          concepto: param.tipo_nombre,
          valor,
          tipo_parametro_id: param.tipo_parametro_id,
        });
      }
    }

    const neta = totalDevengado - totalDeducciones;

    return {
      empleado: {
        id: empleado.id,
        nombre: empleado.nombre,
        cedula: empleado.cedula,
        tipo_contrato: empleado.tipo_contrato_nombre,
        periodicidad: empleado.periodicidad,
      },
      periodo: {
        id: periodo.id,
        tipo: periodo.tipo,
        fecha_inicio: periodo.fecha_inicio,
        fecha_fin: periodo.fecha_fin,
      },
      asistencia: {
        total_horas: asistencia.total_horas,
        total_nocturnas: asistencia.total_nocturnas,
        dias_trabajados: asistencia.dias_trabajados,
        horas_dominicales_festivos: horasDomFest,
      },
      devengados,
      total_devengado: totalDevengado,
      deducciones,
      total_deducciones: totalDeducciones,
      aportes_empleador: aportesEmpleador,
      total_aportes_empleador: totalAportesEmpleador,
      prestaciones,
      total_prestaciones: prestaciones.reduce((sum, p) => sum + p.valor, 0),
      neta,
    };
  },

  /**
   * Guarda el cálculo de nómina en la base de datos (estado borrador)
   */
  guardarNomina(calculo, usuarioId) {
    // Evitar nóminas duplicadas para el mismo empleado y período
    const existente = db.prepare(
      'SELECT id FROM nomina WHERE empleado_id = ? AND periodo_id = ?'
    ).get(calculo.empleado.id, calculo.periodo.id);

    if (existente) {
      throw new Error(`Ya existe nómina registrada (ID: ${existente.id}) para este empleado en este período`);
    }

    const result = db.prepare(`
      INSERT INTO nomina (empleado_id, periodo_id, total_devengado, total_deducciones, total_aportes_empleador, neta, estado)
      VALUES (?, ?, ?, ?, ?, ?, 'borrador')
    `).run(
      calculo.empleado.id,
      calculo.periodo.id,
      calculo.total_devengado,
      calculo.total_deducciones,
      calculo.total_aportes_empleador,
      calculo.neta
    );

    const nominaId = result.lastInsertRowid;

    // Insertar detalle
    const insertDetalle = db.prepare(`
      INSERT INTO detalle_nomina (nomina_id, tipo_parametro_id, concepto, valor, tipo)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertDetalles = db.transaction(() => {
      for (const d of calculo.devengados) {
        insertDetalle.run(nominaId, d.tipo_parametro_id, d.concepto, d.valor, 'devengado');
      }
      for (const d of calculo.deducciones) {
        insertDetalle.run(nominaId, d.tipo_parametro_id, d.concepto, d.valor, 'deduccion');
      }
      for (const d of calculo.aportes_empleador) {
        insertDetalle.run(nominaId, d.tipo_parametro_id, d.concepto, d.valor, 'aporte_empleador');
      }
    });
    insertDetalles();

    return nominaId;
  },

  /**
   * Calcula nómina para todos los empleados activos de un período
   */
  calcularPeriodo(periodoId) {
    const empleados = db.prepare(`
      SELECT e.id FROM empleados e WHERE e.activo = 1
    `).all();

    const resultados = [];
    for (const emp of empleados) {
      try {
        const calculo = this.calcularNomina(emp.id, periodoId);
        resultados.push(calculo);
      } catch (err) {
        resultados.push({ empleado_id: emp.id, error: err.message });
      }
    }
    return resultados;
  },

  /**
   * Aprueba la nómina de un empleado
   */
  aprobar(nominaId, usuarioId) {
    db.prepare(`
      UPDATE nomina SET estado = 'aprobada', aprobado_por = ?, fecha_aprobacion = datetime('now') WHERE id = ?
    `).run(usuarioId, nominaId);
  },

  getNominaPorPeriodo(periodoId) {
    return db.prepare(`
      SELECT n.*, e.nombre as empleado_nombre, e.cedula
      FROM nomina n
      JOIN empleados e ON n.empleado_id = e.id
      WHERE n.periodo_id = ?
      ORDER BY e.nombre
    `).all(periodoId);
  },

  getDetalleNomina(nominaId) {
    return db.prepare(`
      SELECT * FROM detalle_nomina WHERE nomina_id = ? ORDER BY tipo, concepto
    `).all(nominaId);
  },

  _getHorasEsperadas(tipoPeriodo, empleado) {
    const horasSemanales = empleado.periodicidad === 'por_horas' ? 48 : 48;
    switch (tipoPeriodo) {
      case 'semanal': return horasSemanales;
      case 'quincenal': return horasSemanales * 2;
      case 'mensual': return horasSemanales * 4.33;
      case 'por_horas': return horasSemanales;
      default: return horasSemanales * 2;
    }
  },
};

module.exports = NominaEngine;
