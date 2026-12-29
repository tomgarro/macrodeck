/* Tom Kit · service worker (v1.0). Copy to the app root as sw.js and set APP below.
   - Network first with a short timeout: when online, every open shows the newest version;
     offline (or a slow network) it opens instantly from the last copy.
   - Activates at once (no "close all tabs" step) and cleans old caches.
   - Generic Web Push: shows what tom-push sends, with the app's own icon and badge. */
const APP = 'newyear';                       // short app id, same as app.json "id"
const CACHE = APP + '-kit-v1';
const SHELL = ['./', 'index.html', 'app.css', 'app.json', 'manifest.webmanifest', 'sw.js', 'tom-update.js', 'fonts/limelight.woff2', 'fonts/josefin.woff2', 'fonts/josefin-700.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png', 'js/protocolo.js', 'js/transporte.js', 'js/iconos_datos.js', 'js/sonidos_datos.js', 'js/base.js', 'js/motor.js', 'js/audio.js', 'js/escena.js', 'js/pantalla.js', 'js/mesa.js', 'js/archivos.js', 'js/avance.js', 'js/cabina.js', 'js/arranque.js',
  'fondos/portada.jpg', 'fondos/premio.jpg', 'fondos/panel.jpg', 'fondos/redoble.jpg', 'fondos/ganador.jpg'];   // igual que NY.APP en js/archivos.js
const TIMEOUT = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith(APP + '-kit-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function fresh(req) {
  // no-cache = revalidate with the server (ETag), so GitHub Pages' 10-minute cache can't serve an old copy
  const r = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
  return fetch(r);
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/avance/')) return;   // el show en curso ya queda guardado en la app
  if (url.pathname.endsWith('/app.json') && url.search.includes('t=')) return;   // update checks always go to the network
  const key = req.mode === 'navigate' ? 'index.html' : url.search.startsWith('?v=') ? url.origin + url.pathname : req;   // ?v= solo evita copias viejas del navegador: se guarda una sola por archivo
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const fromCache = () => caches.match(key, { ignoreSearch: req.mode === 'navigate' });
    const t = setTimeout(() => fromCache().then((hit) => { if (hit && !done) { done = true; resolve(hit); } }), TIMEOUT);
    fresh(req).then((res) => {
      clearTimeout(t);
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); }
      if (!done) { done = true; resolve(res); }
    }).catch(() => {
      clearTimeout(t);
      fromCache().then((hit) => { if (!done) { done = true; resolve(hit || Response.error()); } });
    });
  }));
});

