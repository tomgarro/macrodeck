// archivos.js - Meter videos, fotos y sonidos en la app; guardar y cargar el show entero en una carpeta (pendrive).
window.NY = window.NY || {};
(function (NY) {
  const EXT = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  const mime = f => f.type || EXT[(f.name.split('.').pop() || '').toLowerCase()] || '';
  const espera = (el, ok, ms) => new Promise((si, no) => { el.addEventListener(ok, si, { once: true }); el.addEventListener('error', () => no(new Error('no se puede leer')), { once: true }); setTimeout(() => no(new Error('tardó demasiado')), ms || 20000); });
  const chico = (src, w, hh) => { const c = document.createElement('canvas'), k = Math.min(1, 320 / w); c.width = Math.round(w * k); c.height = Math.round(hh * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .7); };
  // Abre el archivo DE VERDAD en este navegador: si aca falla, en el show tambien
  async function revisar(blob, tipo) {
    const u = URL.createObjectURL(blob);
    try {
      if (tipo === 'imagen') { const i = new Image(); i.src = u; await i.decode(); return { mini: chico(i, i.naturalWidth, i.naturalHeight), dur: 0 }; }
      if (tipo === 'audio') { return Object.assign({ mini: '' }, await NY.audio.medirNivel(await blob.arrayBuffer())); }
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = u; await espera(v, 'loadeddata');
      if (!v.videoWidth) throw new Error('se escucha pero no se ve');
      const dur = isFinite(v.duration) ? v.duration : 0; if (dur > .5) { v.currentTime = dur * .3; await espera(v, 'seeked'); }
      const r = { dur, mini: chico(v, v.videoWidth, v.videoHeight) }; v.removeAttribute('src'); v.load(); return r;
    } finally { URL.revokeObjectURL(u); }
  }
  NY.revisar = revisar;
  NY.meter = async function (f, id) {
    const m = mime(f), tipo = m.startsWith('video/') ? 'video' : m.startsWith('audio/') ? 'audio' : m.startsWith('image/') ? 'imagen' : '';
    if (!tipo) throw new Error('no es video, audio ni imagen');
    let r; try { r = await revisar(f, tipo); } catch (e) { throw new Error(tipo === 'video' ? 'Chrome no puede con ese video (' + e.message + '). Pasalo a MP4 (H.264)' : e.message); }
    const x = { id: id || NY.id(), nombre: f.name.replace(/\.[^.]+$/, ''), archivo: f.name, tipo, mime: m, tam: f.size, dur: r.dur, mini: r.mini, ...(tipo === 'audio' ? { lufs: r.lufs, pico: r.pico } : {}), blob: f.type ? f : new Blob([f], { type: m }) };
    await NY.db.poner(x); return x;
  };
  const limpio = s => s.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 80) || 'archivo';
  // Archivos de la propia app, para que el pendrive ande solo (sin internet, abriendo index.html)
  NY.APP = ['index.html', 'app.css', 'app.json', 'manifest.webmanifest', 'sw.js', 'tom-update.js', 'fonts/limelight.woff2', 'fonts/josefin.woff2', 'fonts/josefin-700.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
    'js/protocolo.js', 'js/transporte.js', 'js/iconos_datos.js', 'js/sonidos_datos.js', 'js/base.js', 'js/motor.js', 'js/audio.js', 'js/escena.js', 'js/pantalla.js', 'js/mesa.js', 'js/archivos.js', 'js/avance.js', 'js/cabina.js', 'js/arranque.js',
  'fondos/portada.jpg', 'fondos/premio.jpg', 'fondos/panel.jpg', 'fondos/redoble.jpg', 'fondos/ganador.jpg'];
  NY.exportar = async function (show, media, decir, dir) {
    dir = dir || await showDirectoryPicker({ mode: 'readwrite', id: 'newyear' });
    const escribir = async (d, nombre, blob) => { const w = await (await d.getFileHandle(nombre, { create: true })).createWritable(); await w.write(blob); await w.close(); };
    const dm = await dir.getDirectoryHandle('archivos', { create: true }), lista = []; let n = 0;
    for (const m of Object.values(media)) { decir(`Copiando ${++n} de ${Object.keys(media).length}…`); const x = await NY.db.media(m.id), nombre = m.id + '-' + limpio(m.archivo || m.nombre); await escribir(dm, nombre, x.blob); lista.push({ id: m.id, nombre: m.nombre, archivo: nombre }); }
    await escribir(dir, 'show.json', new Blob([JSON.stringify({ newyear: 1, show, media: lista }, null, 1)], { type: 'application/json' }));
    if (location.protocol !== 'file:') { decir('Copiando la app…'); const da = await dir.getDirectoryHandle('app', { create: true });
      for (const f of NY.APP) { const p = f.split('/'), d = p[1] ? await da.getDirectoryHandle(p[0], { create: true }) : da, r = await fetch(f); if (!r.ok) throw new Error('No se pudo copiar ' + f); await escribir(d, p[p.length - 1], await r.blob()); } }
    return lista.length;
  };
  // files: todo lo elegido (carpeta exportada, o un show.json suelto). Devuelve { show, faltan }
  NY.importar = async function (files, decir) {
    const j = files.find(f => /(^|\/)show[^/]*\.json$/i.test(f.webkitRelativePath || f.name)) || files.find(f => /\.json$/i.test(f.name) && !/(app|package)\.json$/i.test(f.name));
    if (!j) throw new Error('Ahí no hay ningún show.json');
    const d = JSON.parse(await j.text()), show = NY.normalizar(d.show || d), porNombre = {}, faltan = []; files.forEach(f => { porNombre[f.name.normalize('NFC')] = f; });
    let n = 0; for (const m of d.media || []) { decir(`Cargando ${++n} de ${d.media.length}…`); const f = porNombre[String(m.archivo).normalize('NFC')]; if (!f) { faltan.push(m.nombre); continue; } try { const x = await NY.meter(f, m.id); x.nombre = m.nombre; await NY.db.poner(x); } catch (e) { faltan.push(m.nombre + ' (' + e.message + ')'); } }
    const f = await NY.filminas(files.filter(x => !(d.media || []).some(m => String(m.archivo).normalize('NFC') === x.name.normalize('NFC'))), show, decir);
    const s = await NY.sonidosTecla(files, show, decir);
    // En la web el show viene sin las musicas: si este navegador ya las tiene cargadas, siguen en su tecla
    for (let i = 5; i < 10; i++) { const k = show.teclas[i], id = idTecla(i); if (k.accion === 'musical' && !k.sonidos.length && await NY.db.media(id)) k.sonidos = [id]; }
    await NY.limpiarFilminas(show);
    return { show, faltan: faltan.concat(f.errores, s.errores), filminas: f };
  };
  // Sonidos de la fila de abajo: A2.mp3, B2.m4a... El nombre dice la tecla
  const idTecla = i => 'tecla-' + 'abcde'[i - 5] + '2';
  NY.teclaDe = f => { const m = /^\s*([a-e])2(?![\p{L}\p{N}])/iu.exec(f.name); return m && mime(f).startsWith('audio/') ? 5 + 'abcde'.indexOf(m[1].toLowerCase()) : -1; };
  NY.sonidosTecla = async function (files, show, decir) {
    const cargados = [], errores = [];
    for (const f of files) {
      const i = NY.teclaDe(f); if (i < 0) continue; const nom = 'ABCDE'[i - 5] + '2'; if (cargados.includes(nom)) { errores.push('hay dos archivos ' + nom); continue; }
      decir('Cargando y nivelando ' + nom + '…');
      try { const x = await NY.meter(f, idTecla(i)); NY.audio.olvidar(x.id); show.teclas[i] = NY.musical(Object.assign({}, show.teclas[i], { accion: 'musical', sonidos: [x.id] })); cargados.push(nom); } catch (e) { errores.push(f.name + ': ' + e.message); }
    }
    return { cargados, errores };
  };
  // Filminas numeradas: 1.png, 2.mp4, 16 Votacion.jpg... El numero de adelante es el lugar en el show, sin importar el tipo de archivo
  NY.numeroDe = f => { const m = /^\s*0*(\d{1,3})(?!\d)/.exec(f.name), t = mime(f); return m && /^(image|video)\//.test(t) ? +m[1] : -1; };
  NY.filminas = async function (files, show, decir) {
    const por = new Map(), errores = [], cargadas = [];
    for (const f of files) { const n = NY.numeroDe(f); if (n < 0) continue; if (por.has(n)) errores.push('hay dos archivos con el ' + n + ' (quedó ' + por.get(n).name + ')'); else por.set(n, f); }
    let k = 0; for (const [n, f] of [...por].sort((a, b) => a[0] - b[0])) {
      decir('Cargando filminas: ' + ++k + ' de ' + por.size + '…');
      try { const x = await NY.meter(f, 'fil-' + n + '-' + NY.id()); poner(show, n, x); cargadas.push(n); } catch (e) { errores.push(f.name + ': ' + e.message); }
    }
    return { cargadas, errores, faltan: NY.faltanFilminas(show) };
  };
  const primero = it => it.tipo === 'filmina' ? it.num : it.nums ? it.nums[0] : null;
  function poner(show, n, x) {
    const v = show.items.find(i => i.nums && i.nums.includes(n)); if (v) { v.placas = Object.assign({}, v.placas, { [['voto', 'ganador'][v.nums.indexOf(n)]]: x.id }); return; }   // fondo propio para la votacion o su ganador
    let it = show.items.find(i => i.tipo === 'filmina' && i.num === n);
    if (!it) { it = Object.assign(NY.itemNuevo('filmina'), { num: n, nombre: x.nombre.replace(/^\s*\d+[\s._-]*/, '') }); const p = show.items.findIndex(i => primero(i) != null && primero(i) > n); show.items.splice(p < 0 ? show.items.length : p, 0, it); }   // numero que no estaba previsto: entra en su lugar
    it.media = x.id; it.clase = x.tipo;
  }
  NY.faltanFilminas = show => show.items.filter((it, i) => it.tipo === 'filmina' && !it.media && !it.opc && !(it.base && show.items.some((x, k) => k < i && x.base && x.media))).map(i => i.num);   // una BASE que no vino repite la anterior: no falta
  // Al reemplazar una filmina, la version anterior no queda ocupando disco
  NY.limpiarFilminas = async function (show) { const usa = new Set(show.items.flatMap(i => [i.media, ...Object.values(i.placas || {})])); for (const m of await NY.db.todas()) if (/^fil-/.test(m.id) && !usa.has(m.id)) await NY.db.borrar(m.id); };
})(window.NY);
