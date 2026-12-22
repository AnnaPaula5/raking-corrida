// Guarda as telas para abrir rápido; sempre tenta a versão nova primeiro.
// "no-cache" faz o navegador perguntar ao servidor se o arquivo mudou,
// em vez de usar a cópia guardada (o GitHub Pages deixa guardar por 10 min).
const CACHE = 'corrida-v27';
const ARQUIVOS = ['./', 'index.html', 'styles.css', 'config.js', 'app.js', 'db.js', 'util.js',
  'manifest.webmanifest', 'logo.png', 'sett-icon-192.png', 'sett-icon-512.png', 'sett-icon-maskable-512.png', 'sett-apple-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
      if (r.ok) {
        const copia = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia));
      }
      return r;
    }).catch(() => caches.match(e.request))
  );
});
