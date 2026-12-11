require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 3001),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  googleCallbackUrl: process.env.GOOGLE_CALLBACK_URL,
  appRedirectUrl: process.env.APP_REDIRECT_URL || 'http://localhost:5173',
  allowedOrigin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173'
};
