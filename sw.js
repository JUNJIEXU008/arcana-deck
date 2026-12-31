const CODE_CACHE = 'arcana-code-v0.4.0';
const MEDIA_CACHE = 'arcana-media-v4';
const MEDIA_EXT_RE = /\.(png|jpe?g|webp|mp3|ogg|wav)$/i;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CODE_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('arcana-') && !keep.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation / HTML: Network-First so new versions activate cleanly, cache fallback offline
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CODE_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static assets: split media (persistent across code updates) vs hashed code bundles
  if (url.pathname.includes('/assets/')) {
    const targetCache = MEDIA_EXT_RE.test(url.pathname) ? MEDIA_CACHE : CODE_CACHE;
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(targetCache).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
