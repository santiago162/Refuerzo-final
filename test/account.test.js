const test = require('node:test');
const assert = require('node:assert/strict');
const Account = require('../src/models/account');

test('cuenta expone únicamente perfil público y valida correo', () => {
  const account = new Account({ id: 8, email: 'demo@example.com', display_name: 'Demo' });
  assert.deepEqual(account.toJSON(), { id: 8, email: 'demo@example.com', nombre: 'Demo' });
  assert.throws(() => new Account({ id: 8, email: 'incorrecto', display_name: 'Demo' }));
});
