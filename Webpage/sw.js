// TongueBlock Cache-First Service Worker for 100% Offline PWA Execution
const APP_VERSION = 'v2026.12.2801';
const CACHE_NAME = 'tongueblock-' + APP_VERSION;
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Install: Cache core application shell without duplicating ~15 MB of standalone HTML files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
});

// Message: Allow app client to trigger instant activation on user "Update Now" action
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING' || (event.data && event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

// Activate: Clean up older cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: cache-first for the app shell only. API traffic is live data and is never
// cached or intercepted, and non-GET requests are left entirely to the browser.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  /* Hygiene, not a bug fix: a write request has no business being answered by a cache.
     (The Cache API refuses to match a non-GET request against a cached GET anyway — the
     method is part of the match — so this is defence in depth, not the cause of the old
     "Community Stats flat in the PWA" report; the causes were the session-only visit ping
     and lesson completions that never sent a milestone, both fixed in 14_stats.js.) */
  if (event.request.method !== 'GET') return;

  /* `/api/tts` is time-sensitive speech; every other API path (`/api/stats`)
     is live data that must be fetched fresh on each read. Neither belongs
     in the shell cache. */
  if (url.pathname.includes('/api/tts')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(JSON.stringify({ error: 'offline', message: 'Using native speech synthesis' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  // Only this origin's shell assets belong in the cache.
  if (url.origin !== self.location.origin) return;

  /* Cache-first for static shell assets, with a background revalidation.
     Both cache writes below are tied to the event with `waitUntil`: an un-awaited
     `cache.put()` races the worker being stopped once the response is delivered, so the
     offline copy could silently stay stale (cached branch) or never be stored at all
     (first-visit branch). The network request is started synchronously so its lifetime is
     registered before the event is dispatched; on a cache hit it is the revalidation and
     its result is not awaited, and on a miss it *is* the response — the cache write is
     awaited before that response is handed to the page, so a page that loads once is
     cached even if the tab closes immediately. */
  const networkPromise = fetch(event.request).then((networkResponse) => {
    if (networkResponse && networkResponse.status === 200) {
      const responseClone = networkResponse.clone();
      // A cache write failure must never fail a request whose response is fine.
      return caches.open(CACHE_NAME)
        .then((cache) => cache.put(event.request, responseClone))
        .catch(() => {})
        .then(() => networkResponse);
    }
    return networkResponse;
  });
  event.waitUntil(networkPromise.catch(() => {}));

  /* An offline navigation the cache has never seen (a query-string variant, a mistyped path)
     falls back to the cached app shell instead of the browser's offline error page. */
  const isNavigation = event.request.mode === 'navigate';
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      if (!isNavigation) return networkPromise;
      return networkPromise.catch(() =>
        caches.match('./').then((shell) => shell || caches.match('./index.html')).then((shell) => {
          if (shell) return shell;
          throw new Error('offline and no cached shell');
        })
      );
    })
  );
});
