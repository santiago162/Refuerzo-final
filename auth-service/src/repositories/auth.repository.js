const postgres = require('postgres');

let client;
function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  if (!client) {
    client = postgres(process.env.DATABASE_URL, {
      ssl: 'require',
      prepare: false,
      max: 5,
      connect_timeout: 10
    });
  }
  return client;
}

const hash = (value) => require('node:crypto').createHash('sha256').update(value).digest('hex');

async function saveState(state, expiresAt) {
  await db()`DELETE FROM authentication.oauth_states WHERE expires_at <= NOW()`;
  await db()`INSERT INTO authentication.oauth_states(state_hash, expires_at)
    VALUES (${hash(state)}, ${expiresAt})`;
}

async function consumeState(state) {
  const rows = await db()`DELETE FROM authentication.oauth_states
    WHERE state_hash = ${hash(state)} AND expires_at > NOW() RETURNING state_hash`;
  return rows.length === 1;
}

async function upsertAccount(email, name) {
  const rows = await db()`INSERT INTO authentication.accounts(email, display_name)
    VALUES (${email.toLowerCase()}, ${name})
    ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name
    RETURNING id, email, display_name`;
  return rows[0];
}

async function saveCode(code, accountId, expiresAt) {
  await db()`DELETE FROM authentication.oauth_codes WHERE expires_at <= NOW()`;
  await db()`INSERT INTO authentication.oauth_codes(code_hash, account_id, expires_at)
    VALUES (${hash(code)}, ${accountId}, ${expiresAt})`;
}

async function consumeCode(code) {
  return db().begin(async (tx) => {
    const rows = await tx`DELETE FROM authentication.oauth_codes
      WHERE code_hash = ${hash(code)} AND expires_at > NOW()
      RETURNING account_id`;
    if (rows.length !== 1) return null;
    const accounts = await tx`SELECT id, email, display_name
      FROM authentication.accounts WHERE id = ${rows[0].account_id}`;
    return accounts[0] || null;
  });
}

module.exports = { saveState, consumeState, upsertAccount, saveCode, consumeCode };
