// Offline support. Everything, the page included, comes from the saved copy.
// The page asks for a newer version once every 7 days (or from Settings) with "?check";
// only then is the saved page replaced. This file does not need to change when only index.html changes.
const PREFIX = "flexsitu-spin-", CACHE = PREFIX + "v3";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
const PAGE = new URL("./", self.location).href;
const INDEX = new URL("index.html", self.location).href;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Only a complete copy of this app may replace the saved page (not an error or Wi-Fi login page).
async function fresh(cache) {
  const r = await fetch(PAGE, {cache: "no-cache"});
  if (!r.ok || r.redirected) throw new Error("unusable response");
  const text = await r.clone().text();
  if (!text.includes('<meta name="app-version"') || !text.trimEnd().endsWith("</html>")) throw new Error("not the app");
  await cache.put(PAGE, r.clone());
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const bare = url.origin + url.pathname, isPage = bare === PAGE || bare === INDEX;
  if (url.searchParams.has("check")) {
    if (isPage) e.respondWith(caches.open(CACHE).then(fresh));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(isPage ? PAGE : req, {ignoreSearch: true});
    if (hit) return hit;
    if (isPage) return fresh(c).catch(() => fetch(req));
    return fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  }));
});
