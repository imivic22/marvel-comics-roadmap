import axios from 'axios';

// The API origin is baked in at BUILD time from VITE_API_URL (e.g.
// https://api.client.com). Empty in dev, so requests are relative and go
// through Vite's proxy. No hardcoded relative '/api' at call sites.
// (LESSONS #17, #24, #25.)
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// Prefix server-hosted asset paths (e.g. '/uploads/…') with the API origin when
// the frontend is a different origin. Absolute / data: URLs pass through.
export function serverAssetUrl(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) return path;
  return API_ORIGIN + path;
}

export const TOKEN_KEY = 'auth_token';
export const USER_KEY = 'auth_user';

const client = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  headers: { 'Content-Type': 'application/json' },
  // Fail fast instead of hanging ~60s to ERR_TIMED_OUT. (LESSONS #31.)
  timeout: 15000,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-retry only IDEMPOTENT requests (GETs) on a network failure. A POST that
// reached the server but answered slowly would be double-submitted if retried,
// so logins etc. are never auto-resent. The 15s timeout above still makes a
// stalled login fail fast with a clear error the user can retry by hand; the
// durable fix for a black-holed connection is fronting the API with
// Cloudflare's proxy, not a client retry. (LESSONS #24, #31.)
function isRetryable(config) {
  if (!config) return false;
  return (config.method || 'get').toLowerCase() === 'get';
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_NET_RETRIES = 2;
const BACKOFF_MS = [500, 1500];

// Endpoints where a 401 is an EXPECTED outcome (bad credentials / dead token)
// and must NOT trigger the refresh + redirect flow.
const AUTH_EXEMPT = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/delete-account',
];
const isAuthExempt = (url = '') => AUTH_EXEMPT.some((p) => url.includes(p));

// Public auth routes must never trigger the "session died → bounce to /login"
// redirect: a background 401 while the user is on the emailed /reset-password
// link would otherwise discard the single-use token in the URL.
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];
export function isPublicPath(pathname) {
  return PUBLIC_PATHS.includes(pathname);
}

function clearAuthAndRedirect() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  if (!isPublicPath(window.location.pathname)) window.location = '/login';
}

let refreshPromise = null;

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;

    // ── Case A: no response = network error / timeout → bounded retry. ───────
    // Separate from the 401 flow below, which only fires when a response exists.
    if (!response && config && isRetryable(config)) {
      config._netRetry = config._netRetry || 0;
      if (config._netRetry < MAX_NET_RETRIES) {
        const wait = BACKOFF_MS[config._netRetry] || 1500;
        config._netRetry += 1;
        await sleep(wait);
        return client(config);
      }
    }

    // ── Case B: 401 on a protected endpoint → one silent refresh, then retry. ─
    if (!response || response.status !== 401 || !config || isAuthExempt(config.url)) {
      return Promise.reject(error);
    }
    if (config._retried) {
      clearAuthAndRedirect();
      return Promise.reject(error);
    }
    try {
      if (!refreshPromise) {
        refreshPromise = client.post('/auth/refresh').finally(() => {
          refreshPromise = null;
        });
      }
      const res = await refreshPromise;
      const newToken = res?.data?.data?.token;
      if (!newToken) throw new Error('No token in refresh response');
      localStorage.setItem(TOKEN_KEY, newToken);
      config._retried = true;
      config.headers = { ...config.headers, Authorization: `Bearer ${newToken}` };
      return client(config);
    } catch {
      clearAuthAndRedirect();
      return Promise.reject(error);
    }
  }
);

export default client;
