// base.js - Ayudas comunes, base de datos del navegador (IndexedDB) y la forma del show.
window.NY = window.NY || {};
(function (NY) {
  // h('div.clase', {onclick, ...}, hijos...) arma un elemento. El texto SIEMPRE entra como texto (nunca como HTML).
  NY.h = function (sel, at, ...hijos) {
    const [tag, ...cl] = sel.split('.'), e = document.createElement(tag || 'div');
    if (cl.length) e.className = cl.join(' ');
    if (at && (typeof at !== 'object' || at.nodeType || Array.isArray(at))) { hijos.unshift(at); at = null; }
    for (const k in at || {}) {
      const v = at[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...hijos.flat(9).filter(x => x != null && x !== false));
    return e;
  };
  NY.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  NY.mmss = s => { s = Math.max(0, Math.round(s || 0)); const m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  NY.LETRAS = ['A', 'B', 'C', 'D', 'E'];

  // ---- Base de datos: 'media' (archivos) y 'kv' (el show y ajustes)
  let abierta;
  function db() {
    return abierta || (abierta = new Promise((ok, mal) => {
      const r = indexedDB.open('newyear', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('media', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
    }));
  }
  const op = (tienda, modo, f) => db().then(d => new Promise((ok, mal) => {
    const t = d.transaction(tienda, modo), r = f(t.objectStore(tienda));
    t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => mal(t.error);
  }));
  const urls = {};
  NY.db = {
    leer: k => op('kv', 'readonly', s => s.get(k)),
    guardar: (k, v) => op('kv', 'readwrite', s => s.put(v, k)),
    media: id => op('media', 'readonly', s => s.get(id)),
    todas: () => op('media', 'readonly', s => s.getAll()),
    poner: m => { if (urls[m.id]) { URL.revokeObjectURL(urls[m.id]); delete urls[m.id]; } return op('media', 'readwrite', s => s.put(m)); },
    borrar: id => op('media', 'readwrite', s => s.delete(id)),
    vaciar: () => op('media', 'readwrite', s => s.clear()),
    async url(id) {
      if (urls[id]) return urls[id];
      const m = await NY.db.media(id);
      if (!m) throw new Error('Falta el archivo');
      return urls[id] || (urls[id] = URL.createObjectURL(m.blob));
    },
  };
  NY.dataBlob = d => { const [c, b] = d.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: /data:([^;]+)/.exec(c)[1] }); };

  // ---- Teclas de fabrica (A1..E1, A2..E2)
  NY.ACCIONES = {
    go: 'GO (lo que sigue)', volver: 'Volver', negro: 'Pantalla negra', logo: 'Logo', cortar: 'Cortar todo',
    sonido: 'Sonido (una vez)', mantener: 'Sonido mientras se mantiene', comodin: 'Comodín del momento', nada: 'Nada',
  };
  NY.teclasFabrica = () => [
    { nombre: 'GO', accion: 'go', icono: 'play' }, { nombre: 'Volver', accion: 'volver', icono: 'anterior' },
    { nombre: 'Negro', accion: 'negro', icono: 'invisible' }, { nombre: 'Logo', accion: 'logo', icono: 'estrella' },
    { nombre: 'Cortar todo', accion: 'cortar', icono: 'stop' },
    { nombre: 'Risas', accion: 'sonido', sonido: '*risas', icono: 'fiesta' }, { nombre: 'Aplausos', accion: 'sonido', sonido: '*aplausos', icono: 'mano' },
    { nombre: 'Redoble', accion: 'mantener', sonido: '*redoble', alSoltar: '*chan', icono: 'tambor' },
    { nombre: 'Grillos', accion: 'sonido', sonido: '*grillos', icono: 'insecto' },
    { nombre: 'Comodín', accion: 'comodin', sonido: '*trombon', icono: 'sorpresa' },
  ];
  NY.TIPOS = {
    placa: 'Placa con texto', video: 'Video', imagen: 'Imagen', elenco: 'Elenco (títulos)', noticia: 'Noticia',
    premio: 'Premio', bloque: 'Separador de bloque', musica: 'Solo música', negro: 'Pantalla negra',
  };
  NY.itemNuevo = tipo => Object.assign({ id: NY.id(), tipo, nombre: '' }, {
    placa: { titulo: 'Título', sub: '' }, video: { media: '', vol: 100, fin: 'logo' }, imagen: { media: '', texto: '' },
    elenco: { titulo: 'Con', nombres: [], seg: 1.6 }, noticia: { titulo: 'Titular', media: '' },
    premio: { titulo: 'Nuevo premio', cands: [], ganador: '', voto: false, seg: 4, foto: '' }, bloque: { titulo: 'Bloque' }, musica: {}, negro: {},
  }[tipo]);
  NY.nombreItem = (it, media) => it.nombre || (it.tipo === 'elenco' ? 'Elenco' : it.titulo) || (it.media && media && media[it.media] && media[it.media].nombre) || NY.TIPOS[it.tipo] || '';
  NY.showNuevo = () => ({ v: 1, nombre: 'Mi show', logo: '', items: [], teclas: NY.teclasFabrica(), vol: { efectos: 80, musica: 70, video: 100 } });
  // Todo show que entra (guardado viejo o importado) pasa por aca: completa lo que falta y descarta lo raro
  NY.normalizar = s => {
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) throw new Error('Ese archivo no es un show de New Year');
    const b = NY.showNuevo(), txt = (x, m) => String(x == null ? '' : x).slice(0, m || 200);
    const o = { v: 1, nombre: txt(s.nombre || b.nombre, 60), logo: txt(s.logo), vol: Object.assign(b.vol, s.vol) };
    o.items = s.items.filter(i => i && NY.TIPOS[i.tipo]).map(i => {
      const n = Object.assign(NY.itemNuevo(i.tipo), i); n.id = txt(i.id || NY.id());
      if (n.cands) n.cands = n.cands.map(c => typeof c === 'string' ? { n: txt(c, 60) } : { n: txt(c.n, 60) });
      if (n.nombres) n.nombres = n.nombres.map(x => txt(x, 60));
      return n;
    });
    o.teclas = b.teclas.map((t, i) => { const x = s.teclas && s.teclas[i]; return x && NY.ACCIONES[x.accion] ? Object.assign({}, x, { nombre: txt(x.nombre, 18) }) : t; });
    return o;
  };
  NY.showPrueba = video => {
    const it = (t, o) => Object.assign(NY.itemNuevo(t), o);
    return NY.normalizar({ nombre: 'Show de prueba', items: [
      it('video', { nombre: 'Intro (video de prueba)', media: video, fin: 'seguir' }),
      it('elenco', { titulo: 'Con', nombres: ['Ana', 'Beto', 'Caro', 'Dani'], musica: '*musica', comodin: '*aplausos' }),
      it('placa', { titulo: 'Monólogo', sub: 'Con su conductor' }),
      it('bloque', { titulo: 'Bloque 1' }),
      it('premio', { titulo: 'Premio directo', cands: [{ n: 'Ana' }, { n: 'Beto' }, { n: 'Caro' }], ganador: 'Beto' }),
      it('premio', { titulo: 'Premio con desempate', cands: [{ n: 'Caro' }, { n: 'Dani' }], voto: true }),
      it('noticia', { titulo: 'La app New Year anda, y nadie lo puede creer' }),
      it('placa', { titulo: '¡Feliz año!', sub: 'Gracias por venir', musica: '*musica' }),
    ] });
  };
})(window.NY);
