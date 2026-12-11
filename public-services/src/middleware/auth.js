const jwt = require('jsonwebtoken');
const env = require('../config/env');

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Sesión no válida' });
  try {
    req.user = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    next();
  } catch {
    return res.status(401).json({ error: 'Sesión no válida o expirada' });
  }
}

module.exports = requireAuth;
