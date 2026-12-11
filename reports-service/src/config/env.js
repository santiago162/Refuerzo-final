require('dotenv').config();
module.exports = {
  port: Number(process.env.PORT || 3002),
  jwtSecret: process.env.JWT_SECRET,
  serviceApiUrl: process.env.SERVICE_API_URL || 'http://localhost:3000',
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  allowedOrigin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173'
};
