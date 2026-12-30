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
  NY.LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];   // hasta 7 candidatos por votacion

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
    go: 'Filmina siguiente', volver: 'Filmina pasada', negro: 'Fundido a negro (y vuelta)', votoA: 'Votar al primero (VOT A)', votoB: 'Votar al segundo (VOT B)', musical: 'Musical', logo: 'Logo', cortar: 'Cortar todo y mostrar el logo', callar: 'Apagar los sonidos con fundido',
    comodin: 'Comodín del momento', nada: 'Nada',
  };
  // Teclas musicales: los mismos modos y opciones que la app de D&D
  NY.MODOS = { musica: 'Música (suena una sola a la vez)', una_vez: 'Una vez', loop: 'Loop (un toque prende, otro apaga)', intro_loop: 'Intro + loop', mantener: 'Mantener (suena mientras apretás)', azar: 'Al azar, de una lista', secuencia: 'Secuencia (cada toque, el siguiente)' };
  NY.RETOQUES = { superponer: 'Suena encima', reiniciar: 'Empieza de nuevo', ignorar: 'No hace nada hasta que termine', apagar: 'Se apaga, con su fade out' };
  NY.GRUPOS = { no: 'No', g1: 'Sí, los del grupo 1', g2: 'Sí, los del grupo 2' };
  NY.musical = o => {
    const n = (x, d, a, b) => x == null || x === '' || !isFinite(x) ? d : Math.max(a, Math.min(b, +x)), k = Object.assign({ accion: 'musical', icono: 'nota' }, o);
    if (!NY.MODOS[k.modo]) k.modo = 'una_vez'; if (!NY.RETOQUES[k.retoque]) k.retoque = 'superponer'; if (!NY.GRUPOS[k.grupo]) k.grupo = 'no';
    // salida: al apagar un loop o soltar; cierre: al final de los que terminan solos
    k.sonidos = (Array.isArray(k.sonidos) ? k.sonidos : []).filter(x => x && typeof x === 'string'); k.vol = n(k.vol, 100, 0, 150); k.entrada = n(k.entrada, 0, 0, 30); k.salida = n(k.salida, .4, 0, 30); k.cierre = n(k.cierre, 0, 0, 30); k.alSoltar = k.alSoltar || ''; k.retoma = k.retoma === 'si' ? 'si' : 'no'; k.repite = k.repite === 'si' ? 'si' : 'no';
    return k;
  };
  NY.teclasFabrica = () => [
    { nombre: 'Pasada', accion: 'volver', icono: 'anterior' }, { nombre: 'Siguiente', accion: 'go', icono: 'siguiente' },
    { nombre: 'Negro', accion: 'negro', icono: 'invisible' }, { nombre: 'VOT A', accion: 'votoA', icono: 'num1' }, { nombre: 'VOT B', accion: 'votoB', icono: 'num2' },
    NY.musical({ nombre: 'Música larga', modo: 'musica', retoma: 'si', repite: 'si', entrada: 2, salida: 2 }),
    ...[1, 2, 3].map(n => NY.musical({ nombre: 'Música corta ' + n, modo: 'musica', entrada: 1, salida: 1.5 })),
    NY.musical({ nombre: 'Aplausos', sonidos: ['*aplausos'], cierre: 1.5, icono: 'mano' }),
  ];
  NY.TIPOS = {
    placa: 'Placa con texto', video: 'Video', imagen: 'Imagen', elenco: 'Elenco (títulos)', noticia: 'Noticia',
    premio: 'Premio', filmina: 'Filmina', bloque: 'Separador de bloque', musica: 'Solo música', negro: 'Pantalla negra',
  };
  NY.itemNuevo = tipo => Object.assign({ id: NY.id(), tipo, nombre: '' }, {
    placa: { titulo: 'Título', sub: '', fondo: '' }, video: { media: '', vol: 100, fin: 'logo' }, imagen: { media: '', texto: '' },
    elenco: { titulo: 'Con', nombres: [], seg: 1.6, fondo: '' }, noticia: { titulo: 'Titular', media: '' },
    premio: { titulo: 'Nuevo premio', cands: [], ganador: '', voto: false, redoble: false, seg: 4, foto: '', placas: {} }, filmina: { num: 0, media: '', clase: '', base: false, rol: '', opc: false, vol: 100, plan: 0, crono: 0, trans: '' }, bloque: { titulo: 'Bloque' }, musica: {}, negro: {},
  }[tipo]);
  NY.nombreItem = (it, media) => it.tipo === 'filmina' ? it.num + ' · ' + (it.nombre || (it.base ? 'BASE' : 'Filmina')) : it.nombre || (it.tipo === 'elenco' ? 'Elenco' : it.titulo) || (it.media && media && media[it.media] && media[it.media].nombre) || NY.TIPOS[it.tipo] || '';
  NY.showNuevo = () => ({ v: 1, nombre: 'Mi show', logo: '', items: [], teclas: NY.teclasFabrica(), vol: { maestro: 100, efectos: 100, musica: 100, video: 100 } });
  // Todo show que entra (guardado viejo o importado) pasa por aca: completa lo que falta y descarta lo raro
  NY.normalizar = s => {
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) throw new Error('Ese archivo no es un show de New Year');
    const b = NY.showNuevo(), txt = (x, m) => String(x == null ? '' : x).slice(0, m || 200);
    const o = { v: 1, nombre: txt(s.nombre || b.nombre, 60), logo: txt(s.logo), total: +s.total || 0, estilo: s.estilo && typeof s.estilo === 'object' ? s.estilo : {}, vol: Object.assign(b.vol, s.vol && s.vol.maestro == null ? { video: s.vol.video == null ? 100 : s.vol.video } : s.vol) };   // antes de la 0.9 los audios no venian nivelados: esos volumenes no sirven
    o.items = s.items.filter(i => i && NY.TIPOS[i.tipo]).map(i => {
      const n = Object.assign(NY.itemNuevo(i.tipo), i); n.id = txt(i.id || NY.id());
      if (n.cands) n.cands = n.cands.map(c => typeof c === 'string' ? { n: txt(c, 60) } : { n: txt(c.n, 60) });
      if (i.tipo === 'premio') n.placas = Object.assign({}, i.placas);
      if (n.nombres) n.nombres = n.nombres.map(x => txt(x, 60));
      return n;
    });
    o.teclas = b.teclas.map((t, i) => { let x = s.teclas && s.teclas[i];
      if (x && (x.accion === 'sonido' || x.accion === 'mantener')) x = Object.assign({}, x, { accion: 'musical', modo: x.accion === 'mantener' ? 'mantener' : 'una_vez', sonidos: [x.sonido], salida: x.accion === 'mantener' ? .1 : .4 });   // teclas de shows anteriores
      if (x && x.accion === 'musical') x = NY.musical(x);
      return x && NY.ACCIONES[x.accion] ? Object.assign({}, x, { nombre: txt(x.nombre, 18) }) : t; });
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
