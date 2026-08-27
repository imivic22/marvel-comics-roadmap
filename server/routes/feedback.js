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
    // success, so bots can't learn which check failed. Only well-formed rows are
    // stored; malformed ones are dropped without a distinguishing error.
    const lenErr = checkLengths({ issue_ref: issueRef, message }, { issue_ref: 80, message: 1000 });
    const valid =
      CATEGORIES.has(category) && message.length > 0 && message.length <= 1000 && issueRef.length <= 80 && !lenErr;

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
