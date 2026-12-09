// Miss Belgica hors ligne.
// La page et ses fichiers sont gardés dans le téléphone : le jeu s'ouvre même
// sans réseau. Quand le réseau est là, la version en ligne est rapatriée en
// arrière-plan et sert à l'ouverture suivante.
// Changer VERSION à chaque publication pour vider l'ancien cache.
const VERSION = 'mb-2026-12-09-7';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONTS.test(req.url)) {
    // polices : une fois chargées, elles ne changent plus
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // fichiers du jeu : la copie gardée d'abord, la mise à jour en arrière-plan
  const key = req.mode === 'navigate' && url.pathname.endsWith('/') ? './index.html' : req;
  e.respondWith(caches.open(VERSION).then(c => c.match(key).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) c.put(key, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })));
});
