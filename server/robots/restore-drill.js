// ROBOT: restore drill. A backup you've never restored is not a backup.
// Downloads the newest backup and restores it into a SCRATCH database (never
// the live one), then reports that it loaded and how many users came back.
// Run monthly. Emails the result.
//
// Needs: DATABASE_URL_SCRATCH (a throwaway DB), the CLOUDFLARE_R2_* keys, email,
// and the `psql` binary. Refuses to run if scratch == live DATABASE_URL.
const { execFile } = require('child_process');
const zlib = require('zlib');
const { promisify } = require('util');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const r2 = require('../lib/r2');
const { sendAdminEmail } = require('../lib/email');

const gunzip = promisify(zlib.gunzip);
const APP = (process.env.APP_NAME || 'app').toLowerCase().replace(/[^a-z0-9-]/g, '-');
const PREFIX = `backups/${APP}/`;

// Run psql against a database. args like ['-c', sql] or ['-f','-'] (+ stdin).
function psql(url, args, stdin) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'psql',
      ['-d', url, '-v', 'ON_ERROR_STOP=1', ...args],
      { maxBuffer: 512 * 1024 * 1024 },
      (err, stdout, stderr) => (err ? reject(new Error(`psql failed: ${stderr || err.message}`)) : resolve(stdout))
    );
    if (stdin) {
      child.stdin.write(stdin);
      child.stdin.end();
    }
  });
}

async function main() {
  const scratch = process.env.DATABASE_URL_SCRATCH;
  if (!scratch) throw new Error('DATABASE_URL_SCRATCH not set — restore drills need a throwaway database');
  if (scratch === process.env.DATABASE_URL) throw new Error('SCRATCH must NOT equal the live DATABASE_URL');
  if (!r2.isConfigured) throw new Error('R2 not configured');

  const backups = (await r2.listObjects(PREFIX)).filter((o) => o.key.endsWith('.sql.gz'));
  if (!backups.length) throw new Error('no backups found to restore');
  backups.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
  const latest = backups[0];

  const sql = (await gunzip(await r2.getObject(latest.key))).toString('utf8');

  // Clean the scratch schema, then load the dump into it.
  await psql(scratch, ['-c', 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;']);
  await psql(scratch, ['-f', '-'], sql);

  const users = (await psql(scratch, ['-tAc', 'SELECT COUNT(*) FROM users;'])).trim();
  const report = `Restore drill PASSED for ${APP}.\nBackup: ${latest.key}\nUsers restored: ${users}`;
  console.log('[restore-drill] ' + report.replace(/\n/g, ' | '));
  await sendAdminEmail(`[Restore drill OK] ${APP}`, report);
}

main().catch(async (err) => {
  console.error('[restore-drill] FAILED:', err.message);
  await sendAdminEmail(`[RESTORE DRILL FAILED] ${APP}`, `A restore drill failed — the backups may not be restorable:\n\n${err.message}`);
  process.exit(1);
});
