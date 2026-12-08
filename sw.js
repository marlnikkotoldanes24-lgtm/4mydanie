const VERSION = "v1";
const CORE_CACHE = "arcade-core-" + VERSION;
const EXTRA_CACHE = "arcade-extra-" + VERSION; // fonts + song

const CORE_FILES = [
  "./", "./index.html", "./blockblast.html", "./jigsaw.html", "./crossword.html",
  "./css/style.css", "./css/blockblast.css", "./css/jigsaw.css", "./css/crossword.css",
  "./js/shared.js", "./js/blockblast.js", "./js/jigsaw.js", "./js/crossword.js",
  "./data/crosswords.json", "./songs/manifest.json",
  "./assets/arcade-city-background.png",
  "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"
];
// Big file: cached separately so a slow download can't break the install.
const SONG_FILES = ["./songs/song.mp3"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const core = await caches.open(CORE_CACHE);
    await core.addAll(CORE_FILES);
    const extra = await caches.open(EXTRA_CACHE);
    await Promise.allSettled(SONG_FILES.map((f) => extra.add(f)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keep = [CORE_CACHE, EXTRA_CACHE];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Google Fonts: cached as they are seen, so the pixel font works offline after one online visit.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith((async () => {
      const cache = await caches.open(EXTRA_CACHE);
      const hit = await cache.match(req);
      const net = fetch(req)
        .then((r) => { if (r.ok || r.type === "opaque") cache.put(req, r.clone()); return r; })
        .catch(() => hit);
      return hit || net;
    })());
    return;
  }

  if (url.origin !== location.origin) return;

  // Same-origin files: cache first, then network.
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) (await caches.open(CORE_CACHE)).put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") return caches.match("./index.html");
      throw err;
    }
  })());
});
