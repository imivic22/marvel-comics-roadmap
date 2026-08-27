// Email via Resend. Falls back to console logging when RESEND_API_KEY isn't set
// so local dev never crashes or silently drops a message. Never throws — an
// email failure must never fail the request that triggered it. (LESSONS #14.)
const { Resend } = require('resend');
const { maskEmail } = require('./redact');

// No hardcoded personal default — this MUST be set per client. (Banyan shipped
// a founder's Gmail as the default; the template refuses to.)
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
// The Resend onboarding sender only delivers to the account owner — real user
// email needs a verified-domain EMAIL_FROM.
const FROM = process.env.EMAIL_FROM || 'onboarding@resend.dev';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

console.log(`[email] Resend ${resend ? 'enabled' : 'DISABLED (RESEND_API_KEY not set)'} — from: ${FROM}`);
if (FROM === 'onboarding@resend.dev' && process.env.NODE_ENV === 'production') {
  console.warn('[email] EMAIL_FROM is the Resend onboarding sender — real users will NOT receive email. Set a verified-domain sender.');
}

// In dev the log IS the delivery channel (verification links). In prod, bodies
// hold personal data that must not sit in hosting logs — masked recipient only.
function logFallback(prefix, to, subject, body) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`${prefix}\nTo: ${to}\nSubject: ${subject}\n${body}`);
  } else {
    console.log(`${prefix} To: ${maskEmail(to)} Subject: ${subject} (body withheld from logs)`);
  }
}

async function sendEmail(to, subject, html, text) {
  if (!resend) {
    logFallback('[email] (no RESEND_API_KEY — logging instead)', to, subject, text || html);
    return { logged: true };
  }
  try {
    const result = await resend.emails.send({ from: FROM, to, subject, html, text });
    if (result.error) {
      console.error(`[email] Resend REJECTED (to: ${maskEmail(to)}, subject: "${subject}"):`, JSON.stringify(result.error));
      logFallback('[email] Fallback log', to, subject, text || html);
      return { error: result.error };
    }
    console.log(`[email] sent id=${result.data?.id || 'unknown'} to=${maskEmail(to)} subject="${subject}"`);
    return result;
  } catch (err) {
    console.error('[email] Send failed:', err.message);
    logFallback('[email] Fallback log', to, subject, text || html);
    return { error: err.message };
  }
}

async function sendAdminEmail(subject, text) {
  if (!ADMIN_EMAIL) {
    console.warn('[email] ADMIN_EMAIL not set — admin notification dropped:', subject);
    return { skipped: true };
  }
  return sendEmail(ADMIN_EMAIL, subject, undefined, text);
}

module.exports = { sendEmail, sendAdminEmail, ADMIN_EMAIL };
