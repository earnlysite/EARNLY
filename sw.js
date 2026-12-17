/* Earnly : service worker (chargement rapide et affichage hors ligne).
   Réseau d'abord pour tout (pages et fichiers), cache seulement en secours hors ligne :
   une mise à jour du site est toujours prise en compte immédiatement.
   Les envois de formulaires (POST, autres domaines) ne sont jamais interceptés.
   Après chaque modification du site, changez VERSION pour vider l'ancien cache. */
const VERSION = 'earnly-v42';
const CORE = ['./', './index.html', './banques.html', './utilisateurs.html', './404.html',
  './earnly.css', './app.css', './core.js', './site.js',
  './simulator.js', './chatbot.js', './fx.css', './fx.js', './anim.css', './anim.js', './scene.js', './api.js', './api.css', './theme.css', './logo-light.png', './logo.png', './favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
