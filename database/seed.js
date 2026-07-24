const db = require('./db');
const { createTables } = require('./schema');
const bcrypt = require('bcrypt');

function seed() {
  console.log('Creando tablas...');
  createTables();

  console.log('Precargando datos por defecto...');

  // ========================================
  // SEDE POR DEFECTO
  // ========================================
  const sedeExiste = db.prepare('SELECT id FROM sedes WHERE id = 1').get();
  if (!sedeExiste) {
    db.prepare(`INSERT INTO sedes (id, nombre, direccion) VALUES (1, 'La Vecindad - Tunja', 'Tunja, Boyacá')`).run();
    console.log('  Sede por defecto creada.');
  }

  // ========================================
  // ROLES (abierto para futuro)
  // ========================================
  const rolAdminExiste = db.prepare("SELECT id FROM roles WHERE nombre = 'Administrador'").get();
  if (!rolAdminExiste) {
    db.prepare(`INSERT INTO roles (nombre, permisos) VALUES ('Administrador', '{"all": true}')`).run();
    console.log('  Rol Administrador creado.');
  }

  // ========================================
  // USUARIO ADMIN POR DEFECTO
  // ========================================
  const adminExiste = db.prepare("SELECT id FROM usuarios WHERE email = 'admin@lavecindad.com'").get();
  if (!adminExiste) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(`INSERT INTO usuarios (nombre, email, password_hash, rol_id) VALUES ('Administrador', 'admin@lavecindad.com', ?, 1)`).run(hash);
    console.log('  Usuario admin creado (admin@lavecindad.com / admin123).');
  }

  // ========================================
  // TIPOS DE PARÁMETRO
  // ========================================
  const insertTipo = db.prepare(`INSERT OR IGNORE INTO tipos_parametro (id, nombre, categoria, tipo_valor, descripcion) VALUES (?, ?, ?, ?, ?)`);

  const tiposParametro = [
    [1,  'Salario mínimo mensual vigente',      'valor_base',       'monto_fijo', 'Salario mínimo legal mensual'],
    [2,  'Valor hora ordinaria',                  'valor_base',       'monto_fijo', 'Valor de la hora ordinaria de trabajo'],
    [3,  'Inicio jornada nocturna',               'valor_base',       'hora',       'Hora de inicio de la jornada nocturna'],
    [4,  'Fin jornada nocturna',                  'valor_base',       'hora',       'Hora de fin de la jornada nocturna'],
    [5,  'Días laborados semana completa',        'valor_base',       'cantidad',   'Número de días en una semana laboral completa'],
    [6,  'Horas semanales tiempo completo',       'valor_base',       'cantidad',   'Horas semanales en tiempo completo'],
    [7,  'Salud empleado',                        'deduccion_empleado','porcentaje', 'Aporte del empleado a salud'],
    [8,  'Pensión empleado',                      'deduccion_empleado','porcentaje', 'Aporte del empleado a pensión'],
    [9,  'Fondo solidaridad pensional (1)',       'deduccion_empleado','porcentaje', 'Fondo de solidaridad pensional tramo 1'],
    [10, 'Salud empleador',                       'aporte_empleador', 'porcentaje', 'Aporte del empleador a salud'],
    [11, 'Pensión empleador',                     'aporte_empleador', 'porcentaje', 'Aporte del empleador a pensión'],
    [12, 'ARL nivel 1',                           'aporte_empleador', 'porcentaje', 'Arl riesgo nivel 1 (bajo)'],
    [13, 'ARL nivel 2',                           'aporte_empleador', 'porcentaje', 'Arl riesgo nivel 2'],
    [14, 'ARL nivel 3',                           'aporte_empleador', 'porcentaje', 'Arl riesgo nivel 3 (medio)'],
    [15, 'ARL nivel 4',                           'aporte_empleador', 'porcentaje', 'Arl riesgo nivel 4'],
    [16, 'ARL nivel 5',                           'aporte_empleador', 'porcentaje', 'Arl riesgo nivel 5 (alto)'],
    [17, 'SENA',                                  'aporte_empleador', 'porcentaje', 'Aporte parafiscal SENA'],
    [18, 'ICBF',                                  'aporte_empleador', 'porcentaje', 'Aporte parafiscal ICBF'],
    [19, 'Caja de compensación familiar',         'aporte_empleador', 'porcentaje', 'Aporte parafiscal caja de compensación'],
    [20, 'Cesantías',                             'prestacion',       'porcentaje', 'Aporte a cesantías'],
    [21, 'Intereses de cesantías',                'prestacion',       'porcentaje', 'Intereses sobre cesantías'],
    [22, 'Prima de servicios',                    'prestacion',       'porcentaje', 'Prima de servicios'],
    [23, 'Vacaciones',                            'prestacion',       'porcentaje', 'Días/porcentaje de vacaciones'],
    [24, 'Recargo nocturno',                      'recargo',          'porcentaje', 'Recargo por trabajo nocturno'],
    [25, 'Recargo dominical/festivo',             'recargo',          'porcentaje', 'Recargo por trabajo dominical o festivo'],
    [26, 'Recargo hora extra diurna',             'recargo',          'porcentaje', 'Recargo por hora extra diurna'],
    [27, 'Recargo hora extra nocturna',           'recargo',          'porcentaje', 'Recargo por hora extra nocturna'],
    [28, 'Porcentaje pago incapacidad empleador','deduccion_empleado','porcentaje', 'Porcentaje de pago en incapacidad (a cargo empleador)'],
  ];

  const insertMany = db.transaction(() => {
    for (const tipo of tiposParametro) {
      insertTipo.run(...tipo);
    }
  });
  insertMany();
  console.log('  Tipos de parámetro creados.');

  // ========================================
  // PARÁMETROS POR DEFECTO (valores de ley colombiana)
  // ========================================
  const insertParam = db.prepare(`
    INSERT OR IGNORE INTO parametros (tipo_parametro_id, valor, fecha_inicio_vigencia, fecha_fin_vigencia, activo, motivo)
    VALUES (?, ?, ?, NULL, 1, 'Valor por defecto - Ley colombiana vigente')
  `);

  const parametros = [
    // [tipo_parametro_id, valor, fecha_inicio]
    [1,  1423500,     '2025-01-01'],  // Salario mínimo mensual 2025
    [2,  7000,        '2025-01-01'],  // Valor hora ordinaria (dato del negocio, editable)
    [3,  1260,        '2025-01-01'],  // Inicio jornada nocturna (21:00 = 21*60 minutos)
    [4,  360,         '2025-01-01'],  // Fin jornada nocturna (06:00 = 6*60 minutos)
    [5,  6,           '2025-01-01'],  // Días laborados semana completa
    [6,  48,          '2025-01-01'],  // Horas semanales tiempo completo
    [7,  4,           '2025-01-01'],  // Salud empleado 4%
    [8,  4,           '2025-01-01'],  // Pensión empleado 4%
    [9,  1,           '2025-01-01'],  // Fondo solidaridad pensional 1%
    [10, 8.5,         '2025-01-01'],  // Salud empleador 8.5%
    [11, 12,          '2025-01-01'],  // Pensión empleador 12%
    [12, 0.522,       '2025-01-01'],  // ARL nivel 1 (0.522%)
    [13, 1.044,       '2025-01-01'],  // ARL nivel 2 (1.044%)
    [14, 2.436,       '2025-01-01'],  // ARL nivel 3 (2.436%)
    [15, 4.350,       '2025-01-01'],  // ARL nivel 4 (4.350%)
    [16, 6.960,       '2025-01-01'],  // ARL nivel 5 (6.960%)
    [17, 2,           '2025-01-01'],  // SENA 2%
    [18, 3,           '2025-01-01'],  // ICBF 3%
    [19, 4,           '2025-01-01'],  // Caja compensación 4%
    [20, 8.33,        '2025-01-01'],  // Cesantías 8.33%
    [21, 1,           '2025-01-01'],  // Intereses cesantías 1%
    [22, 8.33,        '2025-01-01'],  // Prima de servicios 8.33%
    [23, 4.17,        '2025-01-01'],  // Vacaciones 4.17%
    [24, 35,          '2025-01-01'],  // Recargo nocturno 35%
    [25, 75,          '2025-01-01'],  // Recargo dominical/festivo 75%
    [26, 25,          '2025-01-01'],  // Hora extra diurna 25%
    [27, 75,          '2025-01-01'],  // Hora extra nocturna 75%
    [28, 66.67,       '2025-01-01'],  // Incapacidad empleador 66.67%
  ];

  const insertParametros = db.transaction(() => {
    for (const [tipoId, valor, fecha] of parametros) {
      insertParam.run(tipoId, valor, fecha);
    }
  });
  insertParametros();
  console.log('  Parámetros legales por defecto creados.');

  // ========================================
  // TIPOS DE CONTRATO
  // ========================================
  const insertContrato = db.prepare(`INSERT OR IGNORE INTO tipos_contrato (id, nombre, periodicidad) VALUES (?, ?, ?)`);
  insertContrato.run(1, 'Tiempo completo', 'quincenal');
  insertContrato.run(2, 'Medio tiempo', 'quincenal');
  insertContrato.run(3, 'Por horas', 'semanal');
  console.log('  Tipos de contrato creados.');

  // ========================================
  // RELACIÓN CONTRATO <-> PARÁMETROS
  // ========================================
  const insertRel = db.prepare(`INSERT OR IGNORE INTO tipo_contrato_parametro (tipo_contrato_id, tipo_parametro_id) VALUES (?, ?)`);

  const relaciones = [
    // Tiempo completo: TODOS los parámetros aplican
    [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6],
    [1, 7], [1, 8], [1, 9],
    [1, 10], [1, 11], [1, 12], [1, 13], [1, 14], [1, 15], [1, 16],
    [1, 17], [1, 18], [1, 19],
    [1, 20], [1, 21], [1, 22], [1, 23],
    [1, 24], [1, 25], [1, 26], [1, 27],
    [1, 28],

    // Medio tiempo: Pensión + ARL + Caja de compensación (sin prestaciones completas)
    [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6],
    [2, 7], [2, 8], [2, 9],
    [2, 10], [2, 11], [2, 12], [2, 13], [2, 14], [2, 15], [2, 16],
    [2, 17], [2, 18], [2, 19],
    [2, 24], [2, 25], [2, 26], [2, 27],
    [2, 28],

    // Por horas / fin de semana: Solo afiliación ARL
    [3, 1], [3, 2], [3, 3], [3, 4],
    [3, 12], [3, 13], [3, 14], [3, 15], [3, 16],
    [3, 24], [3, 25], [3, 26], [3, 27],
  ];

  const insertRelaciones = db.transaction(() => {
    for (const [contratoId, paramId] of relaciones) {
      insertRel.run(contratoId, paramId);
    }
  });
  insertRelaciones();
  console.log('  Relaciones contrato-parámetro creadas.');

  // ========================================
  // TIPOS DE NOVEDAD
  // ========================================
  const insertNovedad = db.prepare(`INSERT OR IGNORE INTO tipos_novedad (id, nombre, descripcion, genera_descuento) VALUES (?, ?, ?, ?)`);
  insertNovedad.run(1, 'Ausencia injustificada', 'Falta sin justificación', 1);
  insertNovedad.run(2, 'Incapacidad general', 'Incapacidad por enfermedad general', 0);
  insertNovedad.run(3, 'Incapacidad laboral', 'Incapacidad por accidente de trabajo', 0);
  insertNovedad.run(4, 'Hora extra diurna', 'Horas extra en jornada diurna', 0);
  insertNovedad.run(5, 'Hora extra nocturna', 'Horas extra en jornada nocturna', 0);
  insertNovedad.run(6, 'Descuento por daños', 'Descuento por daño a equipo o inventario', 1);
  insertNovedad.run(7, 'Descuadre de caja', 'Descuadre individual en caja', 1);
  insertNovedad.run(8, 'Permiso sin goce de salario', 'Permiso autorizado sin pago', 1);
  insertNovedad.run(9, 'Descuento por adelanto', 'Adelanto de salario', 1);
  console.log('  Tipos de novedad creados.');

  // ========================================
  // FESTIVOS COLOMBIANOS 2025
  // ========================================
  const insertFestivo = db.prepare(`INSERT OR IGNORE INTO festivos (fecha, nombre) VALUES (?, ?)`);
  const festivos = [
    ['2025-01-01', 'Año Nuevo'],
    ['2025-01-06', 'Día de los Reyes Magos'],
    ['2025-03-19', 'Día de San José'],
    ['2025-04-17', 'Jueves Santo'],
    ['2025-04-18', 'Viernes Santo'],
    ['2025-05-01', 'Día del Trabajo'],
    ['2025-05-29', 'Ascensión del Señor'],
    ['2025-06-09', 'Corpus Christi'],
    ['2025-06-23', 'Sagrado Corazón de Jesús'],
    ['2025-06-29', 'San Pedro y San Pablo'],
    ['2025-07-20', 'Día de la Independencia'],
    ['2025-08-07', 'Batalla de Boyacá'],
    ['2025-08-15', 'Asunción de la Virgen'],
    ['2025-10-12', 'Día de la Raza'],
    ['2025-11-01', 'Todos los Santos'],
    ['2025-11-11', 'Independencia de Cartagena'],
    ['2025-12-08', 'Inmaculada Concepción'],
    ['2025-12-25', 'Navidad'],
  ];
  const insertFestivos = db.transaction(() => {
    for (const [fecha, nombre] of festivos) {
      insertFestivo.run(fecha, nombre);
    }
  });
  insertFestivos();
  console.log('  Festivos 2025 creados.');

  console.log('\nSeed completado exitosamente.');
}

if (require.main === module) {
  seed();
  db.close();
}

module.exports = { seed };
