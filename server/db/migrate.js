// Real migration runner (not schema-replay-on-boot). Applies every *.sql file
// in db/migrations in filename order exactly once, each in its own
// transaction, tracked in a schema_migrations ledger. (LESSONS #6, #21;
// fixes Banyan's "replay the whole schema every boot" open risk.)
//
// Add a change: drop a new numbered file in db/migrations (e.g. 0002_add_x.sql).
// It runs on the next `npm run migrate` (and on boot via db.init()). Never edit
// an already-applied migration — add a new one.
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function runMigrations(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const applied = new Set(
    (await pool.query('SELECT filename FROM schema_migrations')).rows.map((r) => r.filename)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort(); // filenames are zero-padded, so lexical order = apply order

  let ran = 0;
  for (const filename of files) {
    if (applied.has(filename)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      await client.query('COMMIT');
      console.log(`[migrate] applied ${filename}`);
      ran++;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw new Error(`Migration ${filename} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
  if (ran === 0) console.log('[migrate] nothing to apply — schema up to date');
}

module.exports = { runMigrations };

// CLI: `npm run migrate`
if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
  const { pool } = require('./index');
  runMigrations(pool)
    .then(() => pool.end())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
