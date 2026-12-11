const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateRate } = require('../src/services/rates/rate.strategy');
const Client = require('../src/models/client');
const Pqrs = require('../src/models/pqrs');
const createCircuitBreaker = require('../src/integrations/circuitBreaker');

test('tarifa por estrategia cambia según servicio y rechaza tipos desconocidos', () => {
  assert.equal(calculateRate('Acueducto'), 2800);
  assert.equal(calculateRate('Energía'), 920);
  assert.throws(() => calculateRate('Internet'), { status: 400 });
});

test('modelos encapsulados validan textos y tipos de PQRS', () => {
  const client = new Client({
    nombre: '  Ana  ', correo: 'ANA@example.com', direccion: 'Calle 1', ciudad: 'Bogotá'
  });
  assert.equal(client.toJSON().nombre, 'Ana');
  assert.equal(client.toJSON().correo, 'ana@example.com');
  assert.throws(() => new Client({ nombre: '', correo: 'x', direccion: 'A', ciudad: 'B' }), { status: 400 });
  assert.throws(() => new Pqrs({ tipo: 'Otro', descripcion: 'Texto' }), { status: 400 });
});

test('circuit breaker abre después del umbral y vuelve a intentar tras el periodo', async () => {
  let time = 0;
  const originalNow = Date.now;
  Date.now = () => time;
  let calls = 0;
  const breaker = createCircuitBreaker(async () => {
    calls += 1;
    throw new Error('offline');
  }, { threshold: 2, resetAfterMs: 100 });
  try {
    await assert.rejects(breaker(), /offline/);
    await assert.rejects(breaker(), /offline/);
    await assert.rejects(breaker(), /abierto/);
    assert.equal(calls, 2);
    time = 101;
    await assert.rejects(breaker(), /offline/);
    assert.equal(calls, 3);
  } finally {
    Date.now = originalNow;
  }
});
