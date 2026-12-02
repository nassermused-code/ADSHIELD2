/* Green Travel customer app: keeps the app shell available offline.
   Pages and scripts load from the network first (always the latest version) and fall back to the
   saved copy when there is no connection. Data from the database is never cached here. */
const CACHE = "gt-app-v1";
const SHELL = ["app.html", "assets/css/style.css", "assets/js/app.js", "assets/js/chat.js", "assets/js/i18n.js", "assets/js/i18n-en.js", "assets/js/i18n-es.js", "assets/js/i18n-fr.js", "assets/img/logo.png", "assets/img/logo-512.png", "manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // database and API calls go straight to the network
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("app.html")))
  );
});
