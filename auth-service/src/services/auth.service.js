const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const repository = require('../repositories/auth.repository');
const Account = require('../models/account');

function requiredGoogleConfig() {
  if (!env.googleClientId || !env.googleClientSecret || !env.googleCallbackUrl) {
    const error = new Error('El inicio de sesión con Google no está configurado');
    error.status = 503;
    throw error;
  }
}

async function createAuthorizationUrl() {
  requiredGoogleConfig();
  const state = crypto.randomBytes(32).toString('hex');
  await repository.saveState(state, new Date(Date.now() + 5 * 60_000));
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: env.googleCallbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account'
  }).toString();
  return { url: url.toString(), state };
}

async function handleGoogleCallback({ code, state, error: oauthError }) {
  if (oauthError) throw Object.assign(new Error('El inicio de sesión fue cancelado'), { status: 400 });
  if (!code || !state || !(await repository.consumeState(state))) {
    throw Object.assign(new Error('El estado OAuth es inválido o expiró'), { status: 401 });
  }
  requiredGoogleConfig();
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: env.googleCallbackUrl,
      grant_type: 'authorization_code'
    }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!tokenResponse.ok) throw Object.assign(new Error('Google no pudo validar la autorización'), { status: 401 });
  const googleTokens = await tokenResponse.json();
  const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${googleTokens.access_token}` },
    signal: AbortSignal.timeout(10_000)
  });
  if (!profileResponse.ok) throw Object.assign(new Error('No fue posible consultar el perfil de Google'), { status: 502 });
  const profile = await profileResponse.json();
  if (!profile.email || profile.email_verified !== true) {
    throw Object.assign(new Error('Google no entregó un correo verificado'), { status: 401 });
  }
  const account = new Account(await repository.upsertAccount(profile.email, profile.name || profile.email));
  const oneTimeCode = crypto.randomBytes(32).toString('hex');
  await repository.saveCode(oneTimeCode, account.id, new Date(Date.now() + 5 * 60_000));
  return oneTimeCode;
}

async function exchangeCode(code) {
  if (typeof code !== 'string' || code.length < 20 || code.length > 200) {
    throw Object.assign(new Error('El código es inválido'), { status: 401 });
  }
  const row = await repository.consumeCode(code);
  if (!row) throw Object.assign(new Error('El código es inválido, expiró o ya fue usado'), { status: 401 });
  const account = new Account(row);
  const token = jwt.sign(
    { sub: String(account.id), email: account.email, name: account.name },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: env.jwtExpiresIn }
  );
  return { token };
}

module.exports = { createAuthorizationUrl, handleGoogleCallback, exchangeCode };
