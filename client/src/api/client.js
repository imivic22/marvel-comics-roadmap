import axios from 'axios';

// API origin baked in at build time (VITE_API_URL); empty in dev so requests
// stay relative and flow through Vite's proxy. (Template convention.)
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const client = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000, // fail fast, never hang to ERR_TIMED_OUT (LESSONS #31)
});

// Bounded retry for NETWORK failures on idempotent GETs only.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BACKOFF_MS = [500, 1500];
client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { response, config } = error;
    if (!response && config && (config.method || 'get').toLowerCase() === 'get') {
      config._netRetry = config._netRetry || 0;
      if (config._netRetry < BACKOFF_MS.length) {
        const wait = BACKOFF_MS[config._netRetry];
        config._netRetry += 1;
        await sleep(wait);
        return client(config);
      }
    }
    return Promise.reject(error);
  }
);

// Time-trap token, fetched when the feedback modal opens. The server ignores
// submissions younger than 3s after issuance (bot behavior).
export function getFeedbackToken() {
  return client.get('/feedback/token').then((r) => r.data.data.t);
}

// The app's only write: report an issue to the feedback desk.
// `website` is the honeypot — real users never fill it. `t` is the time-trap token.
export function postFeedback({ issue_ref, category, message, website, t }) {
  return client.post('/feedback', { issue_ref, category, message, website, t });
}

export default client;
