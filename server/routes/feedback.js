// Feedback desk — the ONLY write path in the app. Readers flag data/tier/link
// errors; rows land 'pending' for Kaimi to review directly in SQL (no admin UI
// in v1). Hardened per handoff §8. Stage 6 adds the time-trap (form-token
// issuance) and the full reject-verification tests; this is the solid base.
const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { checkLengths } = require('../lib/validate');

const router = express.Router();
const CATEGORIES = new Set(['data', 'tier', 'link', 'other']);

// Salted hash of the client IP — we never store the raw IP. (handoff §8)
function hashIp(ip) {
  const salt = process.env.FEEDBACK_IP_SALT || '';
  return crypto.createHash('sha256').update(`${salt}|${String(ip || '')}`).digest('hex');
}

// ── Time-trap (handoff §8) ───────────────────────────────────────────────────
// The client fetches a signed timestamp token when the modal opens; a
// submission must arrive AT LEAST 3s after issuance (humans take longer than
// that to type) and within 24h (no eternal replay). Bots that post instantly —
// with no token, a forged token, or a too-fresh one — are silently dropped.
const MIN_AGE_MS = 3000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function sign(ts) {
  const salt = process.env.FEEDBACK_IP_SALT || '';
  return crypto.createHmac('sha256', `${salt}|token`).update(String(ts)).digest('hex');
}
function issueToken() {
  const ts = Date.now();
  return `${ts}.${sign(ts)}`;
}
function tokenPassesTrap(t) {
  if (typeof t !== 'string') return false;
  const dot = t.indexOf('.');
  if (dot === -1) return false;
  const ts = t.slice(0, dot);
  const sig = t.slice(dot + 1);
  if (!/^\d+$/.test(ts)) return false;
  const expected = sign(ts);
  if (sig.length !== expected.length) return false;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  } catch {
    return false;
  }
  const age = Date.now() - Number(ts);
  return age >= MIN_AGE_MS && age <= MAX_AGE_MS;
}

// The client calls this when the feedback modal opens.
router.get('/token', (req, res) => {
  res.json({ success: true, data: { t: issueToken() } });
});

// Per-IP rate limit: 5 submissions/hour in prod.
const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 5 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: true, data: { received: true } }, // don't reveal the limit shape
});

router.post('/', feedbackLimiter, async (req, res) => {
  try {
    const body = req.body || {};

    // Honeypot: a hidden field real users never see. If a bot fills it, accept
    // silently and drop. (handoff §8)
    if (body.website) return res.json({ success: true, data: { received: true } });

    const category = String(body.category || '');
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const issueRef = typeof body.issue_ref === 'string' ? body.issue_ref.trim() : '';

    // Validate silently: once past the honeypot we ALWAYS return the same flat
    // success, so bots can't learn which check failed (including the time-trap).
    // Only well-formed rows are stored; the rest are dropped indistinguishably.
    const lenErr = checkLengths({ issue_ref: issueRef, message }, { issue_ref: 80, message: 1000 });
    const valid =
      CATEGORIES.has(category) &&
      message.length > 0 && message.length <= 1000 &&
      issueRef.length <= 80 && !lenErr &&
      tokenPassesTrap(body.t);

    if (valid) {
      await db.run(
        'INSERT INTO feedback (issue_ref, category, message, ip_hash) VALUES ($1, $2, $3, $4)',
        [issueRef || null, category, message, hashIp(req.ip)]
      );
    }

    return res.json({ success: true, data: { received: true } });
  } catch (err) {
    console.error('Feedback error:', err);
    // Keep the response shape flat even on error.
    return res.json({ success: true, data: { received: true } });
  }
});

module.exports = router;
