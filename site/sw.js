// Svitlo Planner works when the power and the mobile network are down.
// The page and its planner are cached on the first visit; later visits open from the cache
// and refresh it in the background. Only this site's own files are cached, never other sites.
const CACHE = "svitlo-v18";
const SHELL = [
  "./", "./index.html", "./styles.css", "./assistant.css", "./site.js", "./icon.svg", "./manifest.webmanifest",
  "./js/app.js", "./js/i18n.js", "./js/planner-core.js", "./js/schedules.js", "./js/manual-entry.js", "./js/estimate.js", "./js/agent-trail.js",
  "./data/odesa-schedules.json",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Schedules change: try the network first, fall back to the last saved copy.
  if (url.pathname.endsWith("/data/odesa-schedules.json")) {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
    return;
  }
  // Everything else: answer from the cache at once, refresh it in the background.
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await fresh) || (req.mode === "navigate" ? c.match("./index.html") : Response.error());
  }));
});
