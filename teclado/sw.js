// sw.js de la PWA del teclado (/macrodeck/teclado/). Guarda la app para abrir sin internet y muestra los avisos push.
// OJO: solo toca sus propias caches ("teclado-..."): la app de D&D vive en el mismo sitio y tiene las suyas.
const V = 'teclado-v3';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('teclado-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// red primero (mejoras al toque) y, sin internet, lo guardado
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(ca => ca.put(e.request, c)).catch(() => {}); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
// ---- Avisos
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (x) { m = { body: e.data ? e.data.text() : '' }; }
  const urgente = m.tipo === 'bateria' || m.tipo === 'equipo_nuevo';
  e.waitUntil(self.registration.showNotification(m.title || 'Macrodeck', {
    body: m.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: m.tag || undefined, renotify: !!m.tag,
    vibrate: urgente ? [120, 60, 120, 60, 240] : [80], requireInteraction: urgente, data: { url: m.url || self.registration.scope },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const propio = cs.find(c => c.url.startsWith(self.registration.scope));
    if (propio && url.startsWith(self.registration.scope)) return propio.focus();
    return self.clients.openWindow(url);
  }));
});
