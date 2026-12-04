const V = 'auralis-v12';
const ASSETS = ['./', './index.html', './style.css', './core.js', './wall.js','./ia.js','./audius.js','./jamendo.js','./spotify.js', './engine.js', './ui.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'auralis-wall').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates show up right away), cache fallback (so it still opens offline).
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method === 'GET' && /(^|\.)wallhaven\.cc$/.test(u.hostname) && /^\/(full|small|lg|orig)|^\/\w\w\/\w+/.test(u.pathname)) {
    e.respondWith((async () => {
      const wc = await caches.open('auralis-wall');
      const hit = await wc.match(r.url);
      if (hit) return hit;
      try {
        const res = await fetch(r);
        if (res && (res.ok || res.type === 'opaque')) { await wc.put(r.url, res.clone()); const ks = await wc.keys(); if (ks.length > 14) await wc.delete(ks[0]); }
        return res;
      } catch (err) { return Response.error(); }
    })());
    return;
  }
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(V);
    try {
      const res = await Promise.race([fetch(r, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
      if (res && res.ok) cache.put(r, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(r, { ignoreSearch: true })) || (await cache.match('./index.html'));
    }
  })());
});
