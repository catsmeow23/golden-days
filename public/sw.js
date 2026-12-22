const CACHE = "golden-days-v2";
const scope = new URL(self.registration.scope);
const root = scope.pathname;
const appShell = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([
    scope.href,
    appShell,
    new URL("manifest.webmanifest", scope).href,
    new URL("icons/icon.svg", scope).href,
    new URL("icons/icon-192.png", scope).href,
  ])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
    } else if (event.request.mode === "navigate" && url.pathname.startsWith(root)) {
      return caches.match(appShell).then((cached) => cached || response);
    }
    return response;
  }).catch(async (error) => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    if (event.request.mode === "navigate" && url.pathname.startsWith(root)) {
      const app = await caches.match(appShell);
      if (app) return app;
    }
    throw error;
  }));
});
