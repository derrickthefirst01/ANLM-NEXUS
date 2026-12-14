/*
 * ANLM NEXUS service worker.
 *
 * Security rules:
 * - API responses (including child records and auth) are never cached or served
 *   from cache. Only the application shell and static build assets are cached.
 * - Cross-origin requests are ignored.
 */
const VERSION = 'anlm-nexus-dev';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;

// __PRECACHE_START__
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];
// __PRECACHE_END__

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#7C1214" />
    <title>ANLM NEXUS — Offline</title>
    <style>
      html, body { height: 100%; margin: 0; }
      body {
        display: grid;
        place-items: center;
        background: #7C1214;
        color: #f5f7fa;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        text-align: center;
        padding: 1.5rem;
      }
      .mark {
        width: 64px;
        height: 64px;
        margin: 0 auto 1.25rem;
        border-radius: 18px;
        background: #ffffff;
        box-shadow: 0 0 0 3px #d6a84f inset, 0 0 0 10px rgb(255 255 255 / 0.16);
      }
      h1 { font-size: 1.15rem; letter-spacing: 0.12em; text-transform: uppercase; }
      p { max-width: 28rem; color: #ecdcdd; line-height: 1.6; font-size: 0.9rem; }
      button {
        margin-top: 1rem;
        border: 0;
        border-radius: 10px;
        background: #ffffff;
        color: #7C1214;
        font-weight: 600;
        padding: 0.65rem 1.2rem;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main>
      <div class="mark" aria-hidden="true"></div>
      <h1>ANLM NEXUS</h1>
      <p>You appear to be offline and this page has not been saved on this device yet. Reconnect, then open the app again.</p>
      <button type="button" onclick="location.reload()">Try again</button>
    </main>
  </body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response.ok) await cache.put(url, response);
          } catch {
            // Keep installing with whatever is reachable; runtime caching fills gaps.
          }
        }),
      );
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API traffic — includes authentication and child records.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request));
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put('/', response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(SHELL_CACHE);
    const cached =
      (await cache.match(request, { ignoreVary: true })) ||
      (await cache.match('/', { ignoreVary: true }));
    if (cached) return cached;
    return new Response(OFFLINE_HTML, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
}

async function staleWhileRevalidate(request) {
  const assetCache = await caches.open(ASSET_CACHE);
  const shellCache = await caches.open(SHELL_CACHE);
  const cached =
    (await assetCache.match(request, { ignoreVary: true })) ??
    (await shellCache.match(request, { ignoreVary: true }));
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) await assetCache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  return cached ?? (await network) ?? new Response('', { status: 504 });
}
