const env = require('../config/env');
const createCircuitBreaker = require('./circuitBreaker');

async function fetchTemperature({ latitude, longitude, date }) {
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return null;
  const url = new URL(env.openMeteoUrl);
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: 'temperature_2m_mean',
    start_date: date,
    end_date: date,
    timezone: 'auto'
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Open-Meteo respondió HTTP ${response.status}`);
  const payload = await response.json();
  const temperature = payload.daily?.temperature_2m_mean?.[0];
  return Number.isFinite(temperature) ? Number(temperature) : null;
}

const protectedFetch = createCircuitBreaker(fetchTemperature);

async function getClimate(input) {
  try {
    return { temperature: await protectedFetch(input), error: null };
  } catch (error) {
    console.error('Fallo al consultar Open-Meteo:', error.message);
    return { temperature: null, error: error.message };
  }
}

module.exports = { getClimate };
