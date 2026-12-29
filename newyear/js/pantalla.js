// pantalla.js - La ventana del proyector (index.html?pantalla). Solo obedece a la cabina; si la cabina se cierra, queda mostrando lo ultimo.
window.NY = window.NY || {};
NY.iniciarPantalla = function () {
  const { h } = NY, canal = new BroadcastChannel('newyear'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.className = 'es-pantalla'; document.title = 'New Year · Pantalla';
  const base = h('div.capas'), tapa = h('div.tapa'), ayuda = h('button.ayuda', { onclick: () => completa() }, 'Llevá esta ventana al proyector y hacé clic para pantalla completa');
  document.body.replaceChildren(base, tapa, ayuda);
  let act = null, e = null, turno = 0, timers = [], volV = 1, salida = '', tapada = null, listo = {}, fun = 0;
  const decir = m => canal.postMessage(Object.assign({ de: 'pantalla' }, m));
  const completa = o => document.documentElement.requestFullscreen(o).catch(() => {});
  document.addEventListener('dblclick', () => document.fullscreenElement ? document.exitFullscreen() : completa());
  const chica = () => !document.fullscreenElement && innerHeight < screen.height - 4;
  const latir = () => { ayuda.hidden = !chica(); decir({ t: 'vivo', completa: !chica(), clave: e && e.clave, extendida: !!screen.isExtended, x: screenX, y: screenY }); };
  setInterval(latir, 1500); addEventListener('resize', latir); document.addEventListener('fullscreenchange', latir);
  addEventListener('pagehide', () => decir({ t: 'chau' }));
  addEventListener('message', ev => { if (ev.origin === location.origin || location.protocol === 'file:') if (ev.data && ev.data.t === 'completa') completa(); });
  let lock; const despierta = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch (x) {} };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && despierta()); despierta();

  async function tocar(v) {
    v.volume = volV * NY.curva(e.vol == null ? 100 : e.vol);
    if (salida && v.setSinkId) await v.setSinkId(salida).catch(() => {});
    if (tapada) return;
    try { await v.play(); } catch (x) {
      if (x.name === 'AbortError') return;
      v.muted = true; decir({ t: 'error', txt: x.name === 'NotAllowedError' ? 'El video va sin sonido: hacé un clic en la ventana del proyector' : 'El video no anda en esta compu' });
      v.play().catch(() => {}); addEventListener('pointerdown', () => { v.muted = false; }, { once: true });
    }
  }
  async function mostrar(n) {
    if (e && n.clave === e.clave && n.k === 'voto') { e = n; if (act && act.clave === n.clave) NY.votos(act, n); return; }
    if (e && n.clave === e.clave && !n.otra) return;
    e = n; const yo = ++turno; timers.forEach(clearTimeout); timers = [];
    const p = NY.dibujar(n), v = p.video;
    if (v) {
      v.onended = () => { if (yo === turno) decir({ t: 'fin', clave: n.clave }); };
      v.onerror = () => { if (yo === turno) decir({ t: 'error', txt: 'Este video no se puede reproducir en esta compu' }); };
      v.ontimeupdate = () => { if (yo === turno) decir({ t: 'tiempo', a: v.currentTime, d: v.duration || 0 }); };
      try { v.src = n.media ? await NY.db.url(n.media) : ''; } catch (x) { decir({ t: 'error', txt: 'Falta el archivo de este video' }); }
      if (yo !== turno) return;
      await new Promise(ok => { if (v.readyState >= 2) return ok(); v.onloadeddata = ok; setTimeout(ok, 1500); });   // el anterior sigue en pantalla hasta que haya un cuadro: nunca se ve negro
      if (yo !== turno) return;
    }
    const fotos = [...p.querySelectorAll('img')].map(i => i.lista).filter(Boolean);      // igual con las placas en imagen: entran recien cuando estan listas
    if (fotos.length) { await Promise.race([Promise.all(fotos), new Promise(ok => setTimeout(ok, 1500))]); if (yo !== turno) return; }
    const viejas = [...base.children]; base.append(p); act = p; p.clave = n.clave; if (n.k === 'voto') NY.votos(p, e);   // los votos que entraron mientras cargaba
    void p.offsetWidth; p.classList.add('ve');
    viejas.forEach(x => { if (x.video) { const vv = x.video, v0 = vv.volume; let k = 0; const f = setInterval(() => { vv.volume = Math.max(0, v0 * (1 - ++k / 8)); if (k >= 8) { clearInterval(f); vv.pause(); } }, 40); } });
    setTimeout(() => viejas.forEach(x => { if (x.video) { x.video.onended = null; x.video.removeAttribute('src'); x.video.load(); } x.remove(); }), 480);
    if (v) tocar(v);
    if (n.k === 'elenco' && !n.fondo) elenco(p, n);
    if (n.k === 'ganador' && !calmo) confeti(p);
  }
  function elenco(p, n) {
    const l = n.nombres || [], caja = p.querySelector('.nom'), s = Math.max(.6, +n.seg || 1.6) * 1000;
    l.forEach((x, i) => timers.push(setTimeout(() => { caja.classList.remove('entra'); void caja.offsetWidth; NY.escribir(caja, x); caja.classList.add('entra'); }, 500 + i * s)));
    timers.push(setTimeout(() => { caja.classList.remove('entra'); void caja.offsetWidth; NY.escribir(caja, l, { ren: 5, max: 100 }); caja.classList.add('entra'); }, 500 + l.length * s));
  }
  function confeti(p) {
    const c = h('canvas.confeti'), W = c.width = 1280, H = c.height = 720, x = c.getContext('2d'); p.append(c);
    const col = ['#d4af37', '#e8c773', '#151512', '#8c6a1a'], ps = Array.from({ length: 170 }, () => ({ x: Math.random() * W, y: -Math.random() * H, v: 2.5 + Math.random() * 4, a: Math.random() * 6, r: .04 + Math.random() * .1, w: 6 + Math.random() * 9, c: col[Math.random() * 4 | 0] }));
    const t0 = performance.now(); let ant = t0;
    (function paso(t) {
      if (!p.isConnected || t - t0 > 9000) return c.remove();
      const d = Math.min(3, (t - ant) / 16.7); ant = t; x.clearRect(0, 0, W, H); x.globalAlpha = Math.min(1, (9000 - (t - t0)) / 1500);
      for (const q of ps) { q.y += q.v * d; q.a += q.r * d; q.x += Math.sin(q.a) * 1.2 * d; if (q.y > H + 20 && t - t0 < 5500) q.y = -20; x.fillStyle = q.c; x.save(); x.translate(q.x, q.y); x.rotate(q.a * .5); x.scale(1, Math.cos(q.a)); x.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); x.restore(); }
      requestAnimationFrame(paso);
    })(t0);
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
    if (m.t === 'estado') { volV = NY.curva(m.vol); salida = m.salida || ''; if (act && act.video) act.video.volume = volV * NY.curva(e.vol == null ? 100 : e.vol); mostrar(m.e); if (m.tapa !== tapada) tapar(m.tapa, m.logo); if (m.pre && !listo[m.pre]) { listo[m.pre] = 1; NY.db.url(m.pre).catch(() => { delete listo[m.pre]; }); } }
    if (m.t === 'cerrar') close();
    if (m.t === 'huevo' && !calmo) { const y = h('div.yuyo', '❋'); document.body.append(y); setTimeout(() => y.remove(), 6500); }
  };
  addEventListener('keydown', ev => { if (ev.key === 'Escape' || ev.ctrlKey || ev.metaKey || ev.altKey) return; ev.preventDefault(); decir({ t: 'tecla', key: ev.key, rep: ev.repeat, abajo: true }); });
  addEventListener('keyup', ev => decir({ t: 'tecla', key: ev.key, abajo: false }));
  latir(); decir({ t: 'hola' });
};
