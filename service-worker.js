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
  "./icons/icon-180.png",
  "./styles/reset.css",
  "./styles/colors.css",
  "./styles/main.css",
  "./scripts/config.js",
  "./scripts/continue-watching.js",
  "./scripts/controls.js",
  "./scripts/dom.js",
  "./scripts/feedback.js",
  "./scripts/files.js",
  "./scripts/gestures.js",
  "./scripts/keyboard.js",
  "./scripts/main.js",
  "./scripts/media-session.js",
  "./scripts/playback.js",
  "./scripts/playlists.js",
  "./scripts/progress.js",
  "./scripts/seek-preview.js",
  "./scripts/state.js",
  "./scripts/storage.js",
  "./scripts/subtitles.js",
  "./scripts/theme-init.js",
  "./scripts/theme.js",
  "./scripts/timeline.js",
  "./scripts/utils.js",
  "./scripts/volume.js",
  "./scripts/whats-new.js",
];

self.addEventListener("install", (e) => {
  // Extension resources are already available offline and can't be cached
  if (!self.location.protocol.startsWith("http")) return;

  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Skip the HTTP cache, which may hold files from an older version
      return cache.addAll(staticResourcesToCache.map((url) => new Request(url, { cache: "reload" })));
    }),
  );
  // Take over right away: the app's files come from the network anyway
  self.skipWaiting();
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

      // The app's own files come from the network first, so updates show up.
      // The HTTP cache must not answer on its own: it could mix files from two
      // versions, and a missing export stops the whole app
      try {
        const networkResponse = await fetch(e.request, { cache: "no-cache" });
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
      // Control the pages opened before this version was installed
      await self.clients.claim();
    })(),
  );
});

if (typeof chrome !== "undefined" && chrome.action) {
  chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
  });
}
