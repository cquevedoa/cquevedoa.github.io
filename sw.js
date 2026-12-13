const CACHE = 'cq-v11';
const SHELL = [
  './',
  'index.html',
  'css/styles.css?v=11',
  'js/main.js?v=11',
  'js/audio.js?v=11',
  'js/scene/textures.js?v=11',
  'js/scene/room.js?v=11',
  'js/scene/objects.js?v=11',
  'js/scene/rubiks.js?v=11',
  'manifest.webmanifest',
  'fonts/ocraext.woff2',
  'img/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  const url = new URL(req.url);
  const isCode =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css');

  // HTML, JS y CSS: siempre red primero para no mezclar código viejo con HTML nuevo
  if (isCode) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
    );
    return;
  }

  // Fuentes e íconos estáticos: caché primero con actualización en segundo plano
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
