const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const requireAuth = require('./middleware/auth');
const reportRoutes = require('./routes/report.routes');

const app = express();
app.use(cors({ origin: env.allowedOrigin }));
app.get('/', (_req, res) => res.json({ servicio: 'reportes-ia', estado: 'activo' }));
app.use('/api/reportes', requireAuth, reportRoutes);
app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    error: error.status ? error.message : 'Error interno al generar el reporte'
  });
});

app.listen(env.port, () => console.log(`Reportes escuchando en puerto ${env.port}`));
