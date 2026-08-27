// Service worker — versioned, and it NEVER precaches '/' or '/index.html' with
// cache.addAll. A host that serves '/index.html' as a redirect produces a
// response flagged redirected:true, which navigations refuse — that's the bare
// ERR_FAILED that took down Banyan's first deploy. Instead we fetch the shell
// once and re-wrap it into a clean, non-redirected response. (LESSONS #26.)
//
// Bump CACHE_VERSION on ANY change to the app shell so old caches are dropped.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `app-shell-${CACHE_VERSION}`;

async function cacheShell() {
  const cache = await caches.open(CACHE_NAME);
  try {
    const res = await fetch('/', { redirect: 'follow' });
    if (res.ok) {
      // Re-wrap so the stored response is NOT flagged redirected.
      const clean = new Response(await res.blob(), {
        status: 200,
        statusText: 'OK',
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
      await cache.put('/', clean.clone());
      await cache.put('/index.html', clean);
    }
  } catch {
    // Offline at install — the shell is re-cached on the first successful
    // online navigation (see the fetch handler below).
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(cacheShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only handle same-origin requests — never touch the API or R2 asset origins.
  if (url.origin !== self.location.origin) return;

  // Navigations: network-first so a new deploy shows immediately. On success,
  // refresh the cached shell (so it self-heals even if install-time caching
  // missed). Offline, fall back to the cached shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
        })
    );
    return;
  }

  // Same-origin static assets (hashed JS/CSS bundles): cache-first, populated on
  // first fetch, so an offline navigation can actually boot the app. Hashed
  // filenames are safe to cache; a CACHE_VERSION bump drops the old ones.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone());
      }
      return response;
    })
  );
});
