require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { createTables } = require('./database/schema');
const authRoutes = require('./src/routes/auth.routes');
const parametrosRoutes = require('./src/routes/parametros.routes');
const empleadosRoutes = require('./src/routes/empleados.routes');
const asistenciaRoutes = require('./src/routes/asistencia.routes');
const periodosRoutes = require('./src/routes/periodos.routes');
const novedadesRoutes = require('./src/routes/novedades.routes');
const nominaRoutes = require('./src/routes/nomina.routes');
const liquidacionesRoutes = require('./src/routes/liquidaciones.routes');
const reportesRoutes = require('./src/routes/reportes.routes');
const festivosRoutes = require('./src/routes/festivos.routes');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3001' }));
app.use(express.json());

// Archivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/parametros', parametrosRoutes);
app.use('/api/empleados', empleadosRoutes);
app.use('/api/asistencia', asistenciaRoutes);
app.use('/api/periodos', periodosRoutes);
app.use('/api/novedades', novedadesRoutes);
app.use('/api/nomina', nominaRoutes);
app.use('/api/liquidaciones', liquidacionesRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/festivos', festivosRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SPA fallback
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

// Init DB and start
createTables();

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

module.exports = app;
