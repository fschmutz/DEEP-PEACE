// Deep Peace service worker: cache-first, versioned. Bump VERSION on every release.
const VERSION = 'dp-v4';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  // 'reload' skips the browser's own cache (Pages allows it 10 minutes): without it a new
  // VERSION could be filled with the page of the previous release, and keep it.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Every project of fschmutz.github.io shares this origin, so keys() lists their caches too.
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('dp-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
