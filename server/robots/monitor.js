// ROBOT: the bot that watches the bot (dead-man's-switch).
// Reads the backup heartbeat from R2 — which is INDEPENDENT of the app host —
// and alarms by email if the last successful backup is missing or too old.
//
// MUST run on a DIFFERENT machine than the app (a home box, a free cron host,
// or a hosted checker). If it ran on the app server, a server outage would
// silence the very alarm meant to catch it.
//
// Needs only: the CLOUDFLARE_R2_* keys + email. (No database access.)
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const r2 = require('../lib/r2');
const { sendAdminEmail } = require('../lib/email');

const APP = (process.env.APP_NAME || 'app').toLowerCase().replace(/[^a-z0-9-]/g, '-');
const MAX_AGE_HOURS = Number(process.env.BACKUP_MAX_AGE_HOURS || 26);
const KEY = `backups/${APP}/heartbeat.json`;

async function alarm(msg) {
  console.error('[monitor] ALARM:', msg);
  await sendAdminEmail(`[BACKUP MONITOR ALARM] ${APP}`, `${msg}\n\nCheck the backup job on the app host — backups may have stopped.`);
}

async function main() {
  if (!r2.isConfigured) throw new Error('R2 not configured');

  let heartbeat;
  try {
    heartbeat = JSON.parse((await r2.getObject(KEY)).toString('utf8'));
  } catch {
    await alarm('No backup heartbeat found at all — backups may have never run.');
    return;
  }

  const ageHours = (Date.now() - new Date(heartbeat.last_success).getTime()) / 3600000;
  if (!Number.isFinite(ageHours) || ageHours > MAX_AGE_HOURS) {
    await alarm(`Last successful backup was ${ageHours.toFixed(1)}h ago (threshold ${MAX_AGE_HOURS}h).`);
  } else {
    console.log(`[monitor] OK — last successful backup ${ageHours.toFixed(1)}h ago`);
  }
}

main().catch((err) => {
  console.error('[monitor] error:', err.message);
  process.exit(1);
});
