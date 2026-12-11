const service = require('../services/auth.service');
const env = require('../config/env');

async function google(req, res, next) {
  try {
    const { url, state } = await service.createAuthorizationUrl();
    res.cookie('oauth_state', state, {
      httpOnly: true, secure: req.secure, sameSite: 'lax', maxAge: 5 * 60_000
    });
    res.redirect(url);
  } catch (error) { next(error); }
}

async function callback(req, res, next) {
  try {
    const cookieState = req.cookies?.oauth_state;
    if (cookieState && cookieState !== req.query.state) {
      throw Object.assign(new Error('La verificación de estado OAuth falló'), { status: 401 });
    }
    res.clearCookie('oauth_state');
    const code = await service.handleGoogleCallback(req.query);
    const redirect = new URL(env.appRedirectUrl);
    redirect.searchParams.set('oauth_code', code);
    res.redirect(redirect.toString());
  } catch (error) { next(error); }
}

async function exchange(req, res, next) {
  try {
    const result = await service.exchangeCode(req.body?.codigo);
    res.json(result);
  } catch (error) { next(error); }
}

function result(req, res) {
  if (!req.query.codigo || req.query.codigo.length > 200) {
    return res.status(400).json({ error: 'Falta el parámetro codigo' });
  }
  return res.json({ mensaje: 'Código OAuth recibido; cámbielo por un token.', codigo: req.query.codigo });
}

function profile(req, res) {
  res.json({ id: req.user.sub, correo: req.user.email, nombre: req.user.name });
}

module.exports = { google, callback, exchange, result, profile };
