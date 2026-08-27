// Data layer — PostgreSQL ONLY. (Banyan started on SQLite and paid for a
// live cutover; the template never does. LESSONS #21, #22.)
//
//   const db = require('./db');
//   await db.all('SELECT * FROM items WHERE user_id = $1', [userId]);
//
// Conventions:
//   * placeholders: $1..$n
//   * ids from inserts: INSERT ... RETURNING id, read via get()
//   * timestamps: timestamptz columns with DEFAULT now(); pass JS Date objects
//     as params and do interval math in SQL — never store datetimes as text.
//   * flags are real BOOLEAN (true/false), not 0/1.
const { Pool, types } = require('pg');
const { runMigrations } = require('./migrate');

// node-postgres returns BIGINT (COUNT/SUM) and NUMERIC (AVG/ROUND) as STRINGS
// by default, which breaks truthiness and arithmetic ("0" is truthy). Coerce
// to numbers at the source. (LESSONS #22 — the unread-badge bug.)
types.setTypeParser(types.builtins.INT8, (v) => (v === null ? null : Number(v)));
types.setTypeParser(types.builtins.NUMERIC, (v) => (v === null ? null : parseFloat(v)));

// Production must never run without a real database. An unset DATABASE_URL used
// to mean "silently write to a disk that gets wiped on deploy" — refuse instead.
if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  console.error('FATAL: DATABASE_URL is required in production. Refusing to start.');
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;

// Explicit TLS mode — never guessed from the URL. (LESSONS #28.)
//   require-verify   → verify the server cert against a pinned CA (most secure)
//   require-noverify → encrypt but don't verify (default for managed hosts)
//   disable          → no TLS (local dev)
function sslConfig() {
  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString || '');
  const mode = process.env.DATABASE_SSL || (isLocal ? 'disable' : 'require-noverify');
  if (mode === 'disable') return undefined;
  if (mode === 'require-verify') {
    return { rejectUnauthorized: true, ca: process.env.DATABASE_CA };
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn('[db] DATABASE_SSL=require-noverify — TLS is on but the cert is NOT verified. Set require-verify + DATABASE_CA for full security.');
  }
  return { rejectUnauthorized: false };
}

// Pool timeouts so an outage fails fast instead of hanging. (LESSONS #5.)
const pool = new Pool({
  connectionString,
  ssl: sslConfig(),
  max: 10,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  statement_timeout: 15000,
  query_timeout: 15000,
});

pool.on('error', (err) => console.error('[db] idle client error:', err.message));

async function all(sql, params = []) {
  const { rows } = await pool.query(sql, params);
  return rows;
}
async function get(sql, params = []) {
  const { rows } = await pool.query(sql, params);
  return rows[0];
}
// Resolves to { changes } — the number of rows affected.
async function run(sql, params = []) {
  const result = await pool.query(sql, params);
  return { changes: result.rowCount || 0 };
}
async function query(sql, params = []) {
  return pool.query(sql, params);
}

// Run any multi-statement write as one atomic transaction on a single
// connection. Usage: await db.tx(async (c) => { await c.query(...); ... })
// (Fixes Banyan's open risk: multi-statement writes weren't atomic.)
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

// Apply any pending migrations before the app serves traffic.
async function init() {
  await runMigrations(pool);
  console.log('[db] PostgreSQL ready');
}

module.exports = { pool, all, get, run, query, tx, init };
