const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const authRoutes = require('./routes/auth.routes');

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: env.allowedOrigin, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.get('/', (_req, res) => res.json({ servicio: 'autenticacion', estado: 'activo' }));
app.use('/api/auth', authRoutes);
app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Error interno del servicio' });
});

if (!env.jwtSecret) console.warn('JWT_SECRET no está configurado; los endpoints protegidos no funcionarán.');
app.listen(env.port, () => console.log(`Autenticación escuchando en puerto ${env.port}`));
