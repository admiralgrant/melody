// Melody service worker: app shell cache for offline use.
// Network-first for HTML/JS so every deploy reaches phones immediately;
// cache-first only for static assets (icons, vendor, css).
const CACHE = "melody-v8";
const SHELL = [".", "index.html", "share.html", "styles.css", "app.js", "manifest.json", "icon-192.png", "icon-512.png", "vendor/ffmpeg.min.js", "vendor/814.ffmpeg.js"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  // never touch cross-origin requests (CDN wasm etc.)
  if (url.origin !== location.origin) return;
  // HTML, JS and navigations: network first, cache as backup
  if (e.request.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith(".js")) {
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return resp;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // static assets: cache first
  e.respondWith(
    caches.match(e.request).then(
      (hit) => hit || fetch(e.request).then((resp) => {
        const copy = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return resp;
      })
    )
  );
});
