const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const requireAuth = require('./middleware/auth');
const businessRoutes = require('./routes/business.routes');

const app = express();
app.use(cors({ origin: env.allowedOrigin }));
app.use(express.json({ limit: '64kb' }));
app.get('/', (_req, res) => res.json({ servicio: 'servicios-publicos', estado: 'activo' }));
app.use('/api', requireAuth, businessRoutes);
app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === '23505') return res.status(409).json({ error: 'El registro ya existe o viola una regla de unicidad' });
  if (error.code === '23503' || error.code === '23514' || error.code === '22P02') {
    return res.status(400).json({ error: 'La referencia o los datos enviados no son válidos' });
  }
  return res.status(error.status || 500).json({
    error: error.status ? error.message : 'Error interno del servicio'
  });
});

app.listen(env.port, () => console.log(`Servicios públicos escuchando en puerto ${env.port}`));
