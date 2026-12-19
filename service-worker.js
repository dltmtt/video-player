const CACHE_NAME = "video-player-pwa-cache";
const dynamicResourcesToCache = [
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
];
const staticResourcesToCache = [
  "./",
  "./?utm_source=pwa",
  "./index.html",
  "./app.webmanifest",
  "./icons/icon.svg",
  "./styles/reset.css",
  "./styles/colors.css",
  "./styles/main.css",
  "./scripts/storage.js",
  "./scripts/script.js",
  "./scripts/recents.js",
];

self.addEventListener("install", (e) => {
  // Extension resources are already available offline and can't be cached
  if (!self.location.protocol.startsWith("http")) return;

  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(staticResourcesToCache);
    }),
  );
});

self.addEventListener("fetch", (e) => {
  const requestUrl = new URL(e.request.url);

  if (e.request.method !== "GET" || !requestUrl.protocol.startsWith("http")) {
    return;
  }

  // Fonts rarely change: serve them from the cache first
  const cacheFirst = dynamicResourcesToCache.includes(requestUrl.origin);
  if (!cacheFirst && requestUrl.origin !== self.location.origin) return;

  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      if (cacheFirst) {
        const cachedResponse = await cache.match(e.request);
        if (cachedResponse) return cachedResponse;
      }

      // The app's own files come from the network first, so updates show up
      try {
        const networkResponse = await fetch(e.request);
        if (networkResponse.ok) {
          e.waitUntil(cache.put(e.request, networkResponse.clone()));
        }
        return networkResponse;
      } catch (err) {
        const cachedResponse = await cache.match(e.request);
        if (cachedResponse) return cachedResponse;
        throw err;
      }
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      // Clean up old caches
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
          return null;
        }),
      );
    })(),
  );
});

if (typeof chrome !== "undefined" && chrome.action) {
  chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
  });
}
