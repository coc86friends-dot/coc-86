/* COC 86 Service Worker — Zero-dependency Network-First with auto cache purge */
const CACHE_VERSION = 'coc86-runtime-v4';
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_VERSION)
            .map((name) => caches.delete(name))
        );
      } catch {
        // Ignore cache cleanup errors in restricted browsing modes
      }
      await self.clients.claim();
    })()
  );
});

function isNetworkFirstAsset(request, url) {
  if (request.mode === 'navigate' || request.destination === 'document') {
    return true;
  }
  const path = url.pathname || '';
  if (path === '/' || path === '/index.html' || path.endsWith('.html')) {
    return true;
  }
  if (
    request.destination === 'script' ||
    request.destination === 'style' ||
    /\.(?:js|mjs|css)$/i.test(path)
  ) {
    return true;
  }
  return false;
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, {
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function networkFirst(request) {
  let cache = null;
  try {
    cache = await caches.open(CACHE_VERSION);
  } catch {
    cache = null;
  }

  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (cache && response && response.status === 200 && response.type === 'basic') {
      cache.put(request, response.clone()).catch(() => {
        // Ignore quota or private-mode cache write failures
      });
    }
    return response;
  } catch {
    if (cache) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate' || request.destination === 'document') {
        const fallbackDoc = await cache.match('/index.html');
        if (fallbackDoc) return fallbackDoc;
      }
    }
    // Final direct fallback without throwing an unhandled promise rejection
    return fetch(request);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin requests (Firebase, Google Auth, Firestore, Drive, YouTube, Fonts)
  if (url.origin !== self.location.origin) return;

  // Never cache version polling or service worker script itself
  if (url.pathname === '/version.json' || url.pathname === '/sw.js') return;

  if (isNetworkFirstAsset(request, url)) {
    event.respondWith(networkFirst(request));
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    (async () => {
      try {
        const allClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of allClients) {
          if (client.url && new URL(client.url).origin === self.location.origin) {
            if ('focus' in client) {
              await client.focus();
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          await self.clients.openWindow(targetUrl);
        }
      } catch {
        // Ignore window focus errors
      }
    })()
  );
});
