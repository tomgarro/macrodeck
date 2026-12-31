// pantalla.js - La ventana del proyector (index.html?pantalla). Solo obedece a la cabina; si la cabina se cierra, queda mostrando lo ultimo.
window.NY = window.NY || {};
NY.iniciarPantalla = function () {
  const { h } = NY, canal = new BroadcastChannel('newyear'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.className = 'es-pantalla'; document.title = 'New Year · Pantalla';
  const base = h('div.capas'), pase = NY.pasador(), tapa = h('div.tapa'), ayuda = h('button.ayuda', { onclick: () => completa() }, 'Llevá esta ventana al proyector y hacé clic para pantalla completa');
  document.body.replaceChildren(base, pase.caja, tapa, ayuda);
  let act = null, e = null, turno = 0, timers = [], volV = 1, salida = '', tapada = null, listo = {}, fun = 0, pausa = false;
  const decir = m => canal.postMessage(Object.assign({ de: 'pantalla' }, m));
  const completa = o => document.documentElement.requestFullscreen(o).catch(() => {});
  document.addEventListener('dblclick', () => document.fullscreenElement ? document.exitFullscreen() : completa());
  const chica = () => !document.fullscreenElement && innerHeight < screen.height - 4;
  const latir = () => { ayuda.hidden = !chica(); decir({ t: 'vivo', v: document.querySelector('meta[name="app-version"]').content, completa: !chica(), clave: e && e.clave, extendida: !!screen.isExtended, x: screenX, y: screenY }); };
  setInterval(latir, 1500); addEventListener('resize', latir); document.addEventListener('fullscreenchange', latir);
  addEventListener('pagehide', () => decir({ t: 'chau' }));
  addEventListener('message', ev => { if (ev.origin === location.origin || location.protocol === 'file:') if (ev.data && ev.data.t === 'completa') completa(); });
  let lock; const despierta = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch (x) {} };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && despierta()); despierta();

  async function tocar(v) {
    v.volume = volV * NY.curva(e.vol == null ? 100 : e.vol);
    if (salida && v.setSinkId) await v.setSinkId(salida).catch(() => {});
    if (tapada || pausa) return;
    try { await v.play(); } catch (x) {
      if (x.name === 'AbortError') return;
      v.muted = true; decir({ t: 'error', txt: x.name === 'NotAllowedError' ? 'El video va sin sonido: hacé un clic en la ventana del proyector' : 'El video no anda en esta compu' });
      v.play().catch(() => {}); addEventListener('pointerdown', () => { v.muted = false; }, { once: true });
    }
  }
  async function mostrar(n, desde) {
    if (e && n.clave === e.clave && n.k === 'voto') { e = n; if (act && act.clave === n.clave) NY.votos(act, n); return; }
    if (e && n.clave === e.clave && !n.otra) return;
    e = n; const yo = ++turno; timers.forEach(clearTimeout); timers = [];
    const p = NY.dibujar(n), v = p.video; let fin = false;
    if (v) {
      v.onended = () => { if (yo === turno) decir({ t: 'fin', clave: n.clave }); };
      v.onerror = () => { if (yo === turno) decir({ t: 'error', txt: 'Este video no se puede reproducir en esta compu' }); };
      v.ontimeupdate = v.onpause = v.onplaying = () => { if (yo === turno) decir({ t: 'tiempo', clave: n.clave, a: v.currentTime, d: v.duration || 0, p: v.paused }); };
      try { v.src = n.media ? await NY.db.url(n.media) : ''; } catch (x) { decir({ t: 'error', txt: 'Falta el archivo de este video' }); }
      if (yo !== turno) return;
      await new Promise(ok => { if (v.readyState >= 2) return ok(); v.onloadeddata = ok; setTimeout(ok, 1500); });   // el anterior sigue en pantalla hasta que haya un cuadro: nunca se ve negro
      if (yo !== turno) return;
      await new Promise(ok => { v.onseeked = ok; fin = desde > 0 && desde >= v.duration - .2; v.currentTime = Math.max(.001, desde || 0); setTimeout(ok, 400); }); if (yo !== turno) return;      // deja el primer cuadro decodificado: hace falta para comparar los marcos y para que arranque sin salto
    }
    const fotos = [...p.querySelectorAll('img')].map(i => i.lista).filter(Boolean);      // igual con las placas en imagen: entran recien cuando estan listas
    if (fotos.length) { await Promise.race([Promise.all(fotos), new Promise(ok => setTimeout(ok, 1500))]); if (yo !== turno) return; }
    const viejas = [...base.children];
    viejas.forEach(x => { if (x.video && !x.baja) { x.baja = 1; const vv = x.video, v0 = vv.volume; let k = 0; const f = setInterval(() => { vv.volume = Math.max(0, v0 * (1 - ++k / 8)); if (k >= 8) { clearInterval(f); vv.pause(); } }, 40); } });
    const soltar = x => { if (x.video) { x.video.onended = null; x.video.removeAttribute('src'); x.video.load(); } x.remove(); };
    await pase.pasar(act, p, n, () => {
      base.prepend(p); act = p; p.clave = n.clave; if (n.k === 'voto') NY.votos(p, e);      // los votos que entraron mientras cargaba
      p.classList.add('ya'); void p.offsetWidth; p.classList.add('ve');
      if (n.k === 'elenco' && !n.fondo) elenco(p, n);
      if (n.gana) pase.caja.append(NY.confeti(1280, () => act === p));
      if (!v) return new Promise(ok => { requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 80); });
      if (!fin) tocar(v); return new Promise(ok => { if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(ok); setTimeout(ok, 300); });      // lo viejo tapa hasta que el video tenga un cuadro puesto
    }, () => [...base.children].forEach(x => { if (x !== act) soltar(x); }), !!tapada || (e.k === 'negro'));
  }
  function elenco(p, n) {
    const l = n.nombres || [], caja = p.querySelector('.nom'), s = Math.max(.6, +n.seg || 1.6) * 1000;
    l.forEach((x, i) => timers.push(setTimeout(() => { caja.classList.remove('entra'); void caja.offsetWidth; NY.escribir(caja, x); caja.classList.add('entra'); }, 500 + i * s)));
    timers.push(setTimeout(() => { caja.classList.remove('entra'); void caja.offsetWidth; NY.escribir(caja, l, { ren: 5, max: 100 }); caja.classList.add('entra'); }, 500 + l.length * s));
  }
  function tapar(t, esc) {
    const an = tapada; tapada = t; if (t) tapa.replaceChildren(); tapa.className = 'tapa' + (t ? ' ve' : '') + (t === 'negro' || an === 'negro' ? ' lenta' : '');   // el negro entra y sale con fundido
    clearInterval(fun); const va = act && act.video;
    if (t === 'negro' && !an && va && !va.paused) { const v0 = va.volume; let k = 0; fun = setInterval(() => { va.volume = Math.max(0, v0 * (1 - ++k / 20)); if (k >= 20) { clearInterval(fun); va.pause(); } }, 50); return; }
    if (t === 'logo') { const l = NY.dibujar(esc); l.classList.add('ve'); tapa.append(l); }
    const v = act && act.video; if (v) { if (t) v.pause(); else if (!v.ended) tocar(v); }
  }
  canal.onmessage = ({ data: m }) => {
    if (m.de !== 'cabina') return;
    if (m.t === 'estado') { const p0 = pausa; pausa = !!m.pausa; const av = act && act.clave === m.e.clave && act.video; if (av && pausa !== p0) { if (pausa) av.pause(); else if (!tapada && !av.ended) tocar(av); } volV = NY.curva(m.vol); salida = m.salida || ''; if (act && act.video) act.video.volume = volV * NY.curva(e.vol == null ? 100 : e.vol); mostrar(m.e, act ? 0 : m.desde); if (m.tapa !== tapada) tapar(m.tapa, m.logo); if (m.pre && !listo[m.pre]) { listo[m.pre] = 1; NY.db.url(m.pre).catch(() => { delete listo[m.pre]; }); } }
    // La cabina mueve el video: aca solo salta, los controles nunca se ven
    if (m.t === 'ir' && act && act.video && act.clave === m.clave) { act.video.currentTime = m.a; if (!pausa && !tapada && act.video.paused) tocar(act.video); }
    if (m.t === 'cerrar') close();
    if (m.t === 'huevo' && !calmo) { const y = h('div.yuyo', '❋'); document.body.append(y); setTimeout(() => y.remove(), 6500); }
  };
  addEventListener('keydown', ev => { if (ev.key === 'Escape' || ev.ctrlKey || ev.metaKey || ev.altKey) return; ev.preventDefault(); decir({ t: 'tecla', key: ev.key, rep: ev.repeat, abajo: true }); });
  addEventListener('keyup', ev => decir({ t: 'tecla', key: ev.key, abajo: false }));
  latir(); decir({ t: 'hola' });
};
