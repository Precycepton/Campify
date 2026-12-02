const V = 'auralis-v2';
const ASSETS = ['./', './index.html', './style.css', './core.js', './wall.js', './engine.js', './ui.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates show up right away), cache fallback (so it still opens offline).
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(V);
    try {
      const res = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
      if (res && res.ok) cache.put(r, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(r, { ignoreSearch: true })) || (await cache.match('./index.html'));
    }
  })());
});
