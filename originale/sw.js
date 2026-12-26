// Uso senza rete: prima la rete, poi la copia salvata. Le chiamate a Google non passano da qui.
const CACHE = 'lindy-hop-v2';
const FILES = ['./', 'css/style.css', 'fonts/outfit.woff2', 'icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest',
  'js/app.js', 'js/config.js', 'js/drag.js', 'js/drive.js', 'js/model.js', 'js/timeline.js', 'js/util.js',
  'js/views/blocchi.js', 'js/views/passi.js', 'js/views/recap.js', 'js/views/ripasso.js', 'js/views/sequenza.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('lindy-hop-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const chiave = e.request.mode === 'navigate' ? './' : e.request;
  const rete = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok && !r.redirected) { const c = await caches.open(CACHE); await c.put(chiave, r.clone()); }
    return r;
  });
  const copia = () => caches.match(chiave);
  // Con rete lentissima, dopo 4 secondi si usa la copia.
  const lenta = new Promise(ok => setTimeout(ok, 4000)).then(copia).then(r => r || rete);
  e.respondWith(Promise.race([rete, lenta]).catch(async () => (await copia()) || Response.error()));
  e.waitUntil(rete.catch(() => {}));
});
