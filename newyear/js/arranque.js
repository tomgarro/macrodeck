// arranque.js - La misma pagina es la cabina o el proyector (?pantalla).
(function () {
  if (/[?&]pantalla/.test(location.search)) return NY.iniciarPantalla();
  NY.avance.leerLink();
  addEventListener('hashchange', () => { NY.avance.leerLink(); location.reload(); });
  window.TOM_UPDATE = { canReload: () => !(NY.enShow && NY.enShow()) };
  if (!window.BroadcastChannel || !window.indexedDB || !window.AudioContext) { document.body.textContent = 'New Year necesita Chrome en una compu.'; return; }
  NY.iniciarCabina().catch(e => { console.error(e); document.body.textContent = 'New Year no pudo arrancar: ' + e.message; });
  if (location.protocol !== 'file:') { const s = document.createElement('script'); s.src = 'tom-update.js'; document.head.append(s); }
})();
