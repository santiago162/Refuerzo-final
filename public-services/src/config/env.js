require('dotenv').config();
module.exports = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  allowedOrigin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173',
  openMeteoUrl: process.env.OPEN_METEO_URL || 'https://archive-api.open-meteo.com/v1/archive'
};
