// ROBOT: nightly database backup.
// pg_dump → gzip → upload to R2 (off-host, survives a dead app server) →
// integrity-check → prune old copies → record a heartbeat so the monitor can
// tell if backups ever stop. Emails the admin on failure. Run by cron.
//
// Needs: DATABASE_URL, the CLOUDFLARE_R2_* keys, and (for the alert) email.
// Requires the `pg_dump` binary on the machine that runs it.
const { execFile } = require('child_process');
const zlib = require('zlib');
const { promisify } = require('util');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const r2 = require('../lib/r2');
const { sendAdminEmail } = require('../lib/email');

const gzip = promisify(zlib.gzip);
const APP = (process.env.APP_NAME || 'app').toLowerCase().replace(/[^a-z0-9-]/g, '-');
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS || 30);
const PREFIX = `backups/${APP}/`;

function pgDump(databaseUrl) {
  return new Promise((resolve, reject) => {
    // --no-owner/--no-acl → portable restores into a fresh database.
    execFile(
      'pg_dump',
      ['--no-owner', '--no-acl', databaseUrl],
      { maxBuffer: 512 * 1024 * 1024 },
      (err, stdout) => (err ? reject(new Error(`pg_dump failed: ${err.message}`)) : resolve(stdout))
    );
  });
}

// A truncated or empty dump must never be accepted as a good backup.
function verifyDump(sql) {
  if (!sql || sql.length < 200) throw new Error('dump too small — likely failed');
  if (!sql.includes('PostgreSQL database dump')) throw new Error('dump missing expected header');
  if (!/CREATE TABLE|COPY |INSERT INTO/.test(sql)) throw new Error('dump contains no schema/data');
}

// Delete backups older than the retention window. Never touches the heartbeat.
async function pruneOld() {
  const cutoff = Date.now() - RETENTION_DAYS * 86400000;
  for (const o of await r2.listObjects(PREFIX)) {
    if (!o.key.endsWith('.sql.gz')) continue;
    if (o.lastModified && new Date(o.lastModified).getTime() < cutoff) {
      await r2.deleteObject(o.key);
      console.log(`[backup] pruned old backup ${o.key}`);
    }
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set');
  if (!r2.isConfigured) throw new Error('R2 not configured — backups need durable off-host storage');

  const sql = await pgDump(process.env.DATABASE_URL);
  verifyDump(sql);
  const gz = await gzip(Buffer.from(sql, 'utf8'));

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const key = `${PREFIX}${stamp}.sql.gz`;
  await r2.putObject(key, gz, 'application/gzip');
  console.log(`[backup] stored ${key} (${(gz.length / 1048576).toFixed(2)} MB)`);

  // Heartbeat — the monitor reads this to know backups are alive.
  await r2.putObject(
    `${PREFIX}heartbeat.json`,
    Buffer.from(JSON.stringify({ last_success: new Date().toISOString(), key, bytes: gz.length }, null, 2)),
    'application/json'
  );

  // Optional dead-man's-switch ping (e.g. healthchecks.io).
  if (process.env.HEARTBEAT_PING_URL) {
    try {
      await fetch(process.env.HEARTBEAT_PING_URL);
    } catch {
      /* a missed ping is exactly what the external monitor is there to catch */
    }
  }

  await pruneOld();
  console.log('[backup] done');
}

main().catch(async (err) => {
  console.error('[backup] FAILED:', err.message);
  await sendAdminEmail(
    `[BACKUP FAILED] ${APP}`,
    `The nightly backup failed:\n\n${err.message}\n\nInvestigate ASAP. The monitor will also alarm if this keeps failing.`
  );
  process.exit(1);
});
