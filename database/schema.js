const db = require('./db');

function createTables() {
  db.exec(`
    -- ========================================
    -- SEDES (preparado para futura multi-sede)
    -- ========================================
    CREATE TABLE IF NOT EXISTS sedes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      direccion TEXT,
      telefono TEXT,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- ROLES (abierto para futuro, ver 4.10)
    -- ========================================
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      permisos TEXT DEFAULT '{}',
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- USUARIOS (autenticación JWT)
    -- ========================================
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      rol_id INTEGER NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (rol_id) REFERENCES roles(id)
    );

    -- ========================================
    -- TIPOS DE PARÁMETRO (catálogo abierto)
    -- ========================================
    CREATE TABLE IF NOT EXISTS tipos_parametro (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      categoria TEXT NOT NULL CHECK(categoria IN (
        'deduccion_empleado',
        'aporte_empleador',
        'prestacion',
        'recargo',
        'valor_base'
      )),
      tipo_valor TEXT NOT NULL CHECK(tipo_valor IN ('porcentaje', 'monto_fijo', 'hora', 'cantidad')),
      descripcion TEXT,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- PARÁMETROS (valores versionados con vigencia)
    -- ========================================
    CREATE TABLE IF NOT EXISTS parametros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_parametro_id INTEGER NOT NULL,
      valor REAL NOT NULL,
      fecha_inicio_vigencia TEXT NOT NULL,
      fecha_fin_vigencia TEXT,
      activo INTEGER NOT NULL DEFAULT 1,
      usuario_id INTEGER,
      motivo TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tipo_parametro_id) REFERENCES tipos_parametro(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    -- ========================================
    -- HISTORIAL DE CAMBIOS DE PARÁMETROS
    -- ========================================
    CREATE TABLE IF NOT EXISTS historial_parametros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parametro_id INTEGER NOT NULL,
      tipo_parametro_id INTEGER NOT NULL,
      valor_anterior REAL,
      valor_nuevo REAL NOT NULL,
      usuario_id INTEGER,
      fecha_cambio TEXT NOT NULL DEFAULT (datetime('now')),
      motivo TEXT,
      FOREIGN KEY (parametro_id) REFERENCES parametros(id),
      FOREIGN KEY (tipo_parametro_id) REFERENCES tipos_parametro(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    -- ========================================
    -- TIPOS DE CONTRATO
    -- ========================================
    CREATE TABLE IF NOT EXISTS tipos_contrato (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      periodicidad TEXT NOT NULL CHECK(periodicidad IN (
        'semanal', 'quincenal', 'mensual', 'por_horas'
      )),
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- RELACIÓN TIPO CONTRATO <-> PARÁMETROS
    -- (la pieza clave: qué params aplican a cada contrato)
    -- ========================================
    CREATE TABLE IF NOT EXISTS tipo_contrato_parametro (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_contrato_id INTEGER NOT NULL,
      tipo_parametro_id INTEGER NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tipo_contrato_id) REFERENCES tipos_contrato(id),
      FOREIGN KEY (tipo_parametro_id) REFERENCES tipos_parametro(id),
      UNIQUE(tipo_contrato_id, tipo_parametro_id)
    );

    -- ========================================
    -- EMPLEADOS
    -- ========================================
    CREATE TABLE IF NOT EXISTS empleados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      cedula TEXT NOT NULL UNIQUE,
      telefono TEXT,
      email TEXT,
      fecha_nacimiento TEXT,
      fecha_ingreso TEXT NOT NULL,
      tipo_contrato_id INTEGER NOT NULL,
      rol TEXT NOT NULL,
      disponibilidad TEXT,
      salario_base REAL,
      sede_id INTEGER DEFAULT 1,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tipo_contrato_id) REFERENCES tipos_contrato(id),
      FOREIGN KEY (sede_id) REFERENCES sedes(id)
    );

    -- ========================================
    -- HISTORIAL DE CAMBIOS POR EMPLEADO
    -- ========================================
    CREATE TABLE IF NOT EXISTS historial_empleados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      campo TEXT NOT NULL,
      valor_anterior TEXT,
      valor_nuevo TEXT NOT NULL,
      usuario_id INTEGER,
      fecha_cambio TEXT NOT NULL DEFAULT (datetime('now')),
      motivo TEXT,
      FOREIGN KEY (empleado_id) REFERENCES empleados(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    -- ========================================
    -- REGISTROS DE ASISTENCIA
    -- ========================================
    CREATE TABLE IF NOT EXISTS registros_asistencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      hora_entrada TEXT NOT NULL,
      hora_salida TEXT,
      horas_trabajadas REAL DEFAULT 0,
      horas_nocturnas REAL DEFAULT 0,
      horas_dominicales_festivos REAL DEFAULT 0,
      origen_registro TEXT NOT NULL DEFAULT 'manual' CHECK(origen_registro IN ('manual', 'dispositivo')),
      observaciones TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (empleado_id) REFERENCES empleados(id)
    );

    -- ========================================
    -- FESTIVOS (editable manualmente)
    -- ========================================
    CREATE TABLE IF NOT EXISTS festivos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- TIPOS DE NOVEDAD (catálogo configurable)
    -- ========================================
    CREATE TABLE IF NOT EXISTS tipos_novedad (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      genera_descuento INTEGER NOT NULL DEFAULT 0,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========================================
    -- NOVEDADES
    -- ========================================
    CREATE TABLE IF NOT EXISTS novedades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      tipo_novedad_id INTEGER NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT,
      dias REAL DEFAULT 0,
      valor_descuento REAL DEFAULT 0,
      descripcion TEXT,
      estado TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente', 'aprobada', 'rechazada')),
      aprobado_por INTEGER,
      fecha_aprobacion TEXT,
      motivo_rechazo TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (empleado_id) REFERENCES empleados(id),
      FOREIGN KEY (tipo_novedad_id) REFERENCES tipos_novedad(id),
      FOREIGN KEY (aprobado_por) REFERENCES usuarios(id)
    );

    -- ========================================
    -- PERÍODOS DE PAGO
    -- ========================================
    CREATE TABLE IF NOT EXISTS periodos_pago (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL CHECK(tipo IN ('semanal', 'quincenal', 'mensual', 'por_horas')),
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'abierto' CHECK(estado IN ('abierto', 'cerrado', 'liquidado')),
      sede_id INTEGER DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (sede_id) REFERENCES sedes(id)
    );

    -- ========================================
    -- NÓMINA (cabecera)
    -- ========================================
    CREATE TABLE IF NOT EXISTS nomina (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      periodo_id INTEGER NOT NULL,
      total_devengado REAL NOT NULL DEFAULT 0,
      total_deducciones REAL NOT NULL DEFAULT 0,
      total_aportes_empleador REAL NOT NULL DEFAULT 0,
      neta REAL NOT NULL DEFAULT 0,
      estado TEXT NOT NULL DEFAULT 'borrador' CHECK(estado IN ('borrador', 'aprobada', 'pagada')),
      aprobado_por INTEGER,
      fecha_aprobacion TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (empleado_id) REFERENCES empleados(id),
      FOREIGN KEY (periodo_id) REFERENCES periodos_pago(id),
      FOREIGN KEY (aprobado_por) REFERENCES usuarios(id)
    );

    -- ========================================
    -- DETALLE DE NÓMINA (líneas de cálculo)
    -- ========================================
    CREATE TABLE IF NOT EXISTS detalle_nomina (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nomina_id INTEGER NOT NULL,
      tipo_parametro_id INTEGER,
      concepto TEXT NOT NULL,
      valor REAL NOT NULL DEFAULT 0,
      tipo TEXT NOT NULL CHECK(tipo IN ('devengado', 'deduccion', 'aporte_empleador')),
      FOREIGN KEY (nomina_id) REFERENCES nomina(id),
      FOREIGN KEY (tipo_parametro_id) REFERENCES tipos_parametro(id)
    );

    -- ========================================
    -- LIQUIDACIONES
    -- ========================================
    CREATE TABLE IF NOT EXISTS liquidaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      fecha_liquidacion TEXT NOT NULL,
      cesantias REAL DEFAULT 0,
      intereses_cesantias REAL DEFAULT 0,
      prima_servicios REAL DEFAULT 0,
      vacaciones REAL DEFAULT 0,
      indemnizacion REAL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      estado TEXT NOT NULL DEFAULT 'borrador' CHECK(estado IN ('borrador', 'aprobada', 'pagada')),
      observaciones TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (empleado_id) REFERENCES empleados(id)
    );

    -- ========================================
    -- DETALLE DE LIQUIDACIÓN
    -- ========================================
    CREATE TABLE IF NOT EXISTS detalle_liquidacion (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      liquidacion_id INTEGER NOT NULL,
      tipo_parametro_id INTEGER,
      concepto TEXT NOT NULL,
      valor REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (liquidacion_id) REFERENCES liquidaciones(id),
      FOREIGN KEY (tipo_parametro_id) REFERENCES tipos_parametro(id)
    );

    -- ========================================
    -- ÍNDICES para performance
    -- ========================================
    CREATE INDEX IF NOT EXISTS idx_parametros_vigencia ON parametros(tipo_parametro_id, activo, fecha_inicio_vigencia);
    CREATE INDEX IF NOT EXISTS idx_asistencia_empleado_fecha ON registros_asistencia(empleado_id, fecha);
    CREATE INDEX IF NOT EXISTS idx_novedades_empleado ON novedades(empleado_id, estado);
    CREATE INDEX IF NOT EXISTS idx_nomina_empleado_periodo ON nomina(empleado_id, periodo_id);
    CREATE INDEX IF NOT EXISTS idx_detalle_nomina_nomina ON detalle_nomina(nomina_id);
    CREATE INDEX IF NOT EXISTS idx_liquidaciones_empleado ON liquidaciones(empleado_id);
  `);

  console.log('Todas las tablas creadas correctamente.');
}

if (require.main === module) {
  createTables();
  db.close();
}

module.exports = { createTables };
