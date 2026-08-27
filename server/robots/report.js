// ROBOT: monthly report. Makes the invisible work visible — emails the client a
// plain-English summary of what happened this month (backups taken, latest
// backup, active accounts, database size). Run monthly. This is the churn-killer
// for care plans: the client SEES the value they're paying for.
//
// Needs: DATABASE_URL, the CLOUDFLARE_R2_* keys, email, and REPORT_EMAIL
// (defaults to ADMIN_EMAIL).
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const r2 = require('../lib/r2');
const db = require('../db');
const { sendEmail } = require('../lib/email');

const APP_NAME = process.env.APP_NAME || 'Your app';
const APP = APP_NAME.toLowerCase().replace(/[^a-z0-9-]/g, '-');
const PREFIX = `backups/${APP}/`;
const REPORT_EMAIL = process.env.REPORT_EMAIL || process.env.ADMIN_EMAIL;

async function main() {
  if (!REPORT_EMAIL) throw new Error('No REPORT_EMAIL or ADMIN_EMAIL set — nowhere to send the report');

  const since = Date.now() - 30 * 86400000;
  const backups = r2.isConfigured
    ? (await r2.listObjects(PREFIX)).filter((o) => o.key.endsWith('.sql.gz') && new Date(o.lastModified).getTime() >= since)
    : [];
  backups.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
  const latest = backups[0];

  const users = (await db.get('SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL'))?.n ?? 0;
  const dbSize = (await db.get('SELECT pg_size_pretty(pg_database_size(current_database())) AS s'))?.s ?? 'unknown';
  const month = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const text = `Here is your ${APP_NAME} report for ${month}.

• Nightly backups taken this month: ${backups.length}
• Most recent backup: ${latest ? new Date(latest.lastModified).toLocaleString() : 'none found'}${latest ? ` (${(latest.size / 1048576).toFixed(1)} MB)` : ''}
• Active accounts: ${users}
• Database size: ${dbSize}

Your site is backed up automatically every night and stored off-site, and the backups are monitored — if one ever fails, we are alerted immediately.

— OhanaFoundry`;

  await sendEmail(
    REPORT_EMAIL,
    `${APP_NAME} — monthly report (${month})`,
    `<pre style="font-family: inherit; white-space: pre-wrap;">${text}</pre>`,
    text
  );
  console.log('[report] sent to', REPORT_EMAIL);
  await db.pool.end();
}

main().catch(async (err) => {
  console.error('[report] FAILED:', err.message);
  try {
    await db.pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
