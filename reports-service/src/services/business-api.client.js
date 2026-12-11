const env = require('../config/env');

function apiBase() {
  const base = new URL(env.serviceApiUrl);
  const localHttp = ['localhost', '127.0.0.1'].includes(base.hostname) && base.protocol === 'http:';
  if (base.protocol !== 'https:' && !localHttp) {
    throw Object.assign(new Error('SERVICE_API_URL debe usar HTTPS fuera de localhost'), { status: 503 });
  }
  return base;
}

async function get(path, token) {
  try {
    const url = new URL(path, apiBase());
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000)
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw Object.assign(new Error(body.error || 'El servicio de negocio rechazó la consulta'), { status: 502 });
    }
    return await response.json();
  } catch (error) {
    if (error.status) throw error;
    console.error('Fallo al consultar servicios públicos:', error.message);
    throw Object.assign(new Error('El servicio de servicios públicos no está disponible'), { status: 503 });
  }
}

module.exports = { get };
