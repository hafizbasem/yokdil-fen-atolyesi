/* Ahsen · YÖKDİL Fen Atölyesi — Network-First (Data) + SWR (Assets) Service Worker */
const APP_VERSION = "v4.0.0";
const CACHE_NAME = `ahsen-yokdil-${APP_VERSION}`;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./css/tokens.css",
  "./css/shared.css",
  "./css/mobile.css",
  "./css/tablet.css",
  "./css/desktop.css",
  "./js/data/ahsen-config.js",
  "./js/data/glossary.js",
  "./js/data/grammar-guide.js",
  "./js/data/sets/osym-2026-1.js",
  "./js/data/sets/osym-2019-2021.js",
  "./js/data/sets/osym-2017-2018.js",
  "./js/data/sets/fen-core.js",
  "./js/data/sets/fen-reading.js",
  "./js/data/pdf-importer.js",
  "./js/core/firebase-cloud.js",
  "./js/core/haptics.js",
  "./js/core/sync.js",
  "./js/core/scratchpad.js",
  "./js/core/store.js",
  "./js/core/gestures.js",
  "./js/core/render-parts.js",
  "./js/views/mobileView.js",
  "./js/views/tabletView.js",
  "./js/views/desktopView.js",
  "./js/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map((u) => new Request(u, { cache: "reload" }))).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING" || (event.data && event.data.type === "SKIP_WAITING")) self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/admin.html") || url.pathname.endsWith("/js/admin.js")) return;

  // Network-First for HTML & data files so Basem's daily notes and new questions appear immediately when online
  const isDataOrHtml =
    req.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.includes("/js/data/");

  if (isDataOrHtml) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  // Stale-While-Revalidate for CSS/JS/icons for instant <50ms Android startup
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
