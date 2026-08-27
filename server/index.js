const path = require('path');
// Load settings from the ONE .env at the project root (matches .env.example).
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// Fail fast on a bad environment. v1 has NO accounts, so there is no JWT_SECRET —
// the only write path is the feedback desk, so we require what that + CORS need.
function checkEnv() {
  const problems = [];
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    for (const key of ['DATABASE_URL', 'CORS_ORIGINS', 'FEEDBACK_IP_SALT']) {
      if (!process.env[key]) problems.push(`${key} — required in production`);
    }
  }
  if (problems.length) {
    console.error('FATAL: environment problems — refusing to start:\n  - ' + problems.join('\n  - '));
    process.exit(1);
  }
  if (!process.env.NODE_ENV) {
    console.warn('[env] NODE_ENV is not set — production guards will NOT activate.');
  }
  if (!process.env.FEEDBACK_IP_SALT) {
    console.warn('[env] FEEDBACK_IP_SALT not set — feedback IP hashes will be unsalted (dev only).');
  }
}
checkEnv();

const db = require('./db');
const feedbackRoutes = require('./routes/feedback');

const app = express();
const isProd = process.env.NODE_ENV === 'production';
const isDev = !isProd;

// Proxy hops in front of us: Cloudflare + Railway = 2. Numeric, never `true`.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 2));

app.use(helmet());

// CORS: production origins from CORS_ORIGINS only; dev also allows loopback/LAN.
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const devLocalOrigin = new RegExp(
  '^https?://(' +
    'localhost|127\\.0\\.0\\.1|\\[::1\\]|' +
    '10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|' +
    '172\\.(1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3}|' +
    '192\\.168\\.\\d{1,3}\\.\\d{1,3}|' +
    '[a-z0-9-]+\\.local' +
    ')(:\\d+)?$',
  'i'
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      if (isDev && devLocalOrigin.test(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// Static-first: era data ships as a committed static era1.json served by
// Cloudflare, so the API's only job is the feedback desk. A short form is the
// only write, so a tiny 64kb body limit is plenty. (handoff §9)
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isDev ? 5000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests — please wait a minute.' },
});
app.use(generalLimiter);
app.use(express.json({ limit: '64kb' }));

app.use('/api/feedback', feedbackRoutes);
app.get('/api/health', (req, res) => res.json({ success: true, data: { status: 'ok' } }));

// 404
app.use((req, res) => res.status(404).json({ success: false, error: 'Not found' }));

// Centralized error handler — never leak internals for 500s in production.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (!isProd) console.error(err);
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, error: 'Not allowed by CORS' });
  }
  const status = err.status || 500;
  const message = isProd && status >= 500 ? 'Internal server error' : err.message || 'Internal server error';
  res.status(status).json({ success: false, error: message });
});

const PORT = process.env.PORT || 3001;

db.init()
  .then(() => {
    app.listen(PORT, () => console.log(`Road to 616 server listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });

module.exports = app;
