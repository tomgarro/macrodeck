// audio.js - Efectos, musica y redoble. Todo sale por un solo AudioContext, asi se elige el parlante una vez.
window.NY = window.NY || {};
(function (NY) {
  let ctx, gEf, gMu, med; const bufs = {}, vivos = new Set(); let musica = null, redoble = null;
  const vol = { maestro: 100, efectos: 100, musica: 100, video: 100 }, curva = v => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.7);
  function iniciar() {
    if (ctx) return ctx;
    ctx = new AudioContext({ latencyHint: 'interactive' });
    med = ctx.createAnalyser(); med.fftSize = 512;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 12; lim.attack.value = .003;   // si se pisan risas y aplausos, no satura
    gEf = ctx.createGain(); gMu = ctx.createGain(); gEf.connect(lim); gMu.connect(lim); lim.connect(med); med.connect(ctx.destination);
    ponerVol({});
    // Los parlantes Bluetooth se duermen en silencio y se comen el principio del sonido: un tono inaudible los mantiene despiertos
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 18; g.gain.value = .003; o.connect(g).connect(ctx.destination); o.start();
    return ctx;
  }
  function ponerVol(v) { Object.assign(vol, v); if (ctx) { gEf.gain.setTargetAtTime(curva(vol.efectos * vol.maestro / 100), ctx.currentTime, .015); gMu.gain.setTargetAtTime(curva(vol.musica * vol.maestro / 100), ctx.currentTime, .04); } }
  const blobDe = async id => id[0] === '*' ? NY.dataBlob(NY.SONIDOS[id.slice(1)]) : (await NY.db.media(id)).blob;
  async function buffer(id) {
    if (!bufs[id]) bufs[id] = (async () => iniciar().decodeAudioData(await (await blobDe(id)).arrayBuffer()))();
    try { return await bufs[id]; } catch (e) { delete bufs[id]; throw e; }
  }
  // ---- Nivel: cada audio se lleva solo al volumen de los videos del show (sonoridad BS.1770, la misma medida que usa la TV), sin pasarse de pico
  const OBJETIVO = -20, niv = {}; let colaNiv = Promise.resolve();       // los videos con sonido promedian -20 LUFS
  // Un mp3 largo se mide de a pedazos cortados entre cuadros: entero, un tema de 20 minutos pide mas de 1 GB de memoria
  function cuadro(u, i) {
    if (u[i] !== 255 || (u[i + 1] & 0xfe) !== 0xfa) return 0;             // MPEG-1 Layer III
    const br = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0][u[i + 2] >> 4], sr = [44100, 48000, 32000, 0][u[i + 2] >> 2 & 3]; return br && sr ? Math.floor(144000 * br / sr) + (u[i + 2] >> 1 & 1) : 0;
  }
  function pedazos(ab, tam) {
    const u = new Uint8Array(ab), l = [0]; if (ab.byteLength <= GRANDE || !(u[0] === 73 && u[1] === 68 && u[2] === 51 || cuadro(u, 0))) return [ab];
    for (let q = tam; q < u.length - tam / 4; q += tam) { let i = q; for (; i < q + 9000; i++) { let k = i, n = 0; for (; n < 4; n++) { const c = cuadro(u, k); if (!c) break; k += c; } if (n === 4) break; } if (i >= q + 9000) return [ab]; l.push(i); }
    return l.map((a, i) => ab.slice(a, l[i + 1] || u.length));
  }
  async function medirNivel(ab) {
    const ps = pedazos(ab, 3 * 1048576), bl = []; let pico = 0, dur = 0;
    for (const x of ps) { const m = await medirBloques(x); for (const z of m.bl) bl.push(z); pico = Math.max(pico, m.pico); dur += m.dur; }
    const L = z => -.691 + 10 * Math.log10(z), med = q => q.reduce((a, x) => a + x, 0) / q.length, v = bl.filter(z => L(z) > -70);
    if (!v.length) return { dur, lufs: null, pico }; const piso = L(med(v)) - 10, w = v.filter(z => L(z) > piso); return { dur, lufs: L(med(w)), pico };
  }
  async function medirBloques(ab) {
    const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(ab), nc = Math.min(2, b.numberOfChannels), oc = new OfflineAudioContext(nc, b.length, 48000), s = oc.createBufferSource(); s.buffer = b;
    s.connect(oc.createIIRFilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585])).connect(oc.createIIRFilter([1, -2, 1], [1, -1.99004745483398, .99007225036621])).connect(oc.destination); s.start();
    const r = await oc.startRendering(), P = 4800, n = Math.max(1, Math.floor(r.length / P)), t = new Float64Array(n); let pico = 0;
    for (let c = 0; c < nc; c++) { const d = r.getChannelData(c), o = b.getChannelData(c); for (let k = 0; k < n; k++) { let x = 0; for (let j = k * P, f = Math.min(d.length, j + P); j < f; j++) x += d[j] * d[j]; t[k] += x / P * (nc === 1 ? 2 : 1); } for (let j = 0; j < o.length; j++) { const a = Math.abs(o[j]); if (a > pico) pico = a; } }   // un mono sale por los dos parlantes
    const bl = []; if (n < 4) bl.push(t.reduce((a, x) => a + x, 0) / n); else for (let k = 0; k + 4 <= n; k++) bl.push((t[k] + t[k + 1] + t[k + 2] + t[k + 3]) / 4);
    return { bl, pico, dur: b.duration };
  }
  const ganancia = m => m.lufs == null ? 1 : Math.min(10 ** ((OBJETIVO - m.lufs) / 20), m.pico ? .95 / m.pico : 1, 8);
  // Los audios cargados antes de esta version se miden una sola vez, de a uno, y el resultado queda guardado
  const nivelDe = id => niv[id] || (niv[id] = colaNiv = colaNiv.catch(() => {}).then(async () => { const m = id[0] === '*' ? null : await NY.db.media(id); if (m && m.lufs !== undefined) return ganancia(m); const x = await medirNivel(await (m ? m.blob : await blobDe(id)).arrayBuffer()); if (m && m.id) { m.lufs = x.lufs; m.pico = x.pico; await NY.db.poner(m); } return ganancia(x); }).catch(() => { delete niv[id]; return 1; }));
  const nivelYa = id => Promise.race([nivelDe(id), new Promise(r => setTimeout(r, 400, 1))]);   // una tecla nunca espera mas que esto
  function lanzar(b, destino, loop, nivel) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!loop; g.gain.value = nivel; s.connect(g).connect(destino); s.start();
    const v = { parar(t) { t = t || .25; vivos.delete(v); g.gain.setTargetAtTime(0, ctx.currentTime, t / 4); try { s.stop(ctx.currentTime + t * 1.5); } catch (e) {} } };
    vivos.add(v); s.onended = () => vivos.delete(v); return v;
  }
  // ---- Teclas musicales (una_vez, loop, intro_loop, mantener, azar, secuencia), con volumen y fundidos por tecla
  const GRANDE = 6 * 1048576, regs = {}, urlsT = {}, est = {};           // los archivos grandes suenan en directo: decodificar un tema entero come mucha memoria
  const estT = i => est[i] || (est[i] = { voces: new Set(), loop: false, abajo: false, sec: 0, bolsa: [], ultimo: '', pedido: 0 });
  const blobT = id => regs[id] || (regs[id] = blobDe(id).catch(e => { delete regs[id]; throw e; }));
  const fund = (p, de, a, t, s) => { p.cancelScheduledValues(t); p.setValueAtTime(de, t); if (s > .02) p.linearRampToValueAtTime(a, t + s); else p.setValueAtTime(a, t); };
  async function voz(i, id, o) {                                         // o: { vol, loop, entrada, cierre, cuando, rate, entero, directo, desde, sigue() }
    const e = estT(i), bl = await blobT(id), directo = o.directo || !o.entero && bl.size > GRANDE, b = directo ? null : await buffer(id), nivel = await nivelYa(id);
    if (o.sigue && !o.sigue()) return null;                              // la soltaron o apagaron mientras cargaba
    const g = ctx.createGain(), f = ctx.createGain(), n = ctx.createGain(), v = { g, vol: o.vol, fin: false }, t = Math.max(ctx.currentTime, o.cuando || 0); g.connect(f); f.connect(n); n.connect(o.musica ? gMu : gEf); n.gain.value = nivel; v.ini = t;   // g: volumen, fade in y apagado; f: fade out del final; n: nivelado
    let sube = o.entrada, baja = o.loop ? 0 : o.cierre || 0;
    const fin = () => { if (v.fin) return; v.fin = true; clearTimeout(v.tm); clearInterval(v.vig); e.voces.delete(v); vivos.delete(v); if (!e.voces.size) e.loop = false; g.disconnect(); f.disconnect(); n.disconnect(); if (v.alFin) v.alFin(); if (NY.audio.onTecla) NY.audio.onTecla(); };
    if (directo) {
      const el = new Audio(urlsT[id] || (urlsT[id] = URL.createObjectURL(bl))), m = ctx.createMediaElementSource(el); el.loop = !!o.loop; m.connect(g); el.onended = fin; v.el = el; if (o.desde) el.currentTime = o.desde;
      v.ya = () => { el.pause(); m.disconnect(); fin(); }; v.listo = el.play(); v.listo.catch(() => v.ya());
      if (baja > .02) v.vig = setInterval(() => { const q = el.duration - el.currentTime; if (!(q <= baja)) return; clearInterval(v.vig); fund(f.gain, 1, .0001, ctx.currentTime, Math.max(.03, q)); }, 50);
    } else {
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1; s.connect(g); s.onended = fin; s.start(t); v.dur = b.duration;
      const largo = b.duration / (o.rate || 1); if (baja > .02) { if (sube + baja > largo) { const r = largo / (sube + baja); sube *= r; baja *= r; } fund(f.gain, 1, .0001, t + largo - baja, baja); }   // si no entran los dos, se achican parejo
      v.ya = () => { try { s.stop(); } catch (x) {} fin(); };
    }
    fund(g.gain, sube > .02 ? .0001 : o.vol, o.vol, t, sube);
    v.parar = s => { if (v.fin || v.yendo) return; v.yendo = true; if (v.alParar) v.alParar(); const a = ctx.currentTime; if (v.ini > a + .02) s = 0; if (!(s > .03)) return v.ya(); fund(g.gain, Math.max(.0001, g.gain.value), .0001, a, s); v.tm = setTimeout(v.ya, s * 1000 + 60); };
    e.voces.add(v); vivos.add(v); return v;
  }
  const apagarT = (i, s) => { const e = estT(i); if (mu.i === i || mu.sig === i) { mu.sig = -1; if (!mu.v) { mu.pedido++; mu.i = -1; } } e.loop = false; e.pedido++; [...e.voces].forEach(v => v.parar(s)); };
  function alAzar(k, e) {                                                // bolsa barajada: no repite seguido
    e.bolsa = e.bolsa.filter(x => k.sonidos.includes(x));
    if (!e.bolsa.length) { e.bolsa = k.sonidos.slice(); for (let n = e.bolsa.length - 1; n > 0; n--) { const j = Math.floor(Math.random() * (n + 1)); [e.bolsa[n], e.bolsa[j]] = [e.bolsa[j], e.bolsa[n]]; } if (e.bolsa.length > 1 && e.bolsa[e.bolsa.length - 1] === e.ultimo) e.bolsa.unshift(e.bolsa.pop()); }
    return e.ultimo = e.bolsa.pop();
  }
  // ---- Musicas: suena una sola. Al tocar otra, la que suena baja entera y recien ahi entra la nueva. Cada una recuerda donde quedo
  const mu = { i: -1, v: null, sig: -1, teclas: null, pedido: 0, pos: {} };
  function musica1(i, teclas) {
    mu.teclas = teclas;
    if (mu.sig === i) { mu.sig = -1; return; }                             // estaba esperando su turno: un segundo toque la saca
    if (mu.v) { const suya = mu.i === i && !mu.v.yendo; mu.sig = suya ? -1 : i; if (!mu.v.yendo) mu.v.parar(teclas[mu.i].salida); return; }
    if (mu.i === i) { mu.pedido++; mu.i = -1; return; }                    // la apagaron mientras cargaba
    return entrar(i);
  }
  async function entrar(i) {
    const k = mu.teclas[i], id = k.sonidos[0], p = ++mu.pedido, q = mu.pos[i], desde = k.retoma === 'si' && q && q.id === id ? q.t : 0; mu.i = i;
    if (musica) NY.audio.pararMusica(k.entrada);
    try {
      if (!id) throw new Error('vacia');
      const v = await voz(i, id, { vol: k.vol / 100, entrada: k.entrada, cierre: k.salida, loop: k.repite === 'si', directo: true, musica: true, desde, sigue: () => mu.pedido === p }); if (!v) return;
      mu.v = v; v.alParar = () => { mu.pos[i] = { id, t: v.el.currentTime }; };
      v.alFin = () => { if (!v.yendo) delete mu.pos[i]; mu.v = null; mu.i = -1; const s = mu.sig; mu.sig = -1; if (s >= 0) entrar(s).catch(x => NY.audio.onError && NY.audio.onError(x)); };
      if (NY.audio.onTecla) NY.audio.onTecla();
      await v.listo.catch(x => { if (x.name !== 'AbortError') throw x; });
    } catch (x) { if (mu.pedido === p && !mu.v) mu.i = -1; throw x; }
  }
  async function teclaMusical(i, k, abajo, teclas) {
    iniciar(); const e = estT(i), o = { vol: k.vol / 100, entrada: k.entrada }, s = k.sonidos; e.abajo = abajo;
    if (!abajo) { if (k.modo !== 'mantener' || !e.loop) return false; apagarT(i, k.salida); return true; }
    if (!s.length) throw new Error('vacia');
    if (k.modo === 'musica') return void await musica1(i, teclas);
    const esLoop = k.modo === 'loop' || k.modo === 'intro_loop';
    if (esLoop && e.loop) return apagarT(i, k.salida);
    if (esLoop || k.modo === 'mantener') {
      if (k.modo === 'mantener') apagarT(i, .05);
      if (esLoop && k.grupo !== 'no') teclas.forEach((x, j) => { if (j !== i && x.accion === 'musical' && x.grupo === k.grupo && estT(j).loop) apagarT(j, x.salida); });
      e.loop = true; const p = ++e.pedido, sigue = () => e.loop && e.pedido === p;
      try {
        if (k.modo !== 'intro_loop' || s.length < 2) return void await voz(i, s[s.length - 1 && k.modo === 'intro_loop' ? s.length - 1 : 0], Object.assign(o, { loop: true, sigue }));
        for (const id of s) await buffer(id);                            // la duracion exacta sale del buffer: la intro y el loop se agendan sin hueco
        let cuando = ctx.currentTime + .06;
        for (let n = 0; n < s.length; n++) { const v = await voz(i, s[n], { vol: o.vol, entrada: n ? 0 : o.entrada, cuando, loop: n === s.length - 1, entero: true, sigue }); if (!v) return; cuando += v.dur; }
      } catch (x) { apagarT(i, 0); throw x; }
      return;
    }
    if (e.voces.size) { if (k.retoque === 'ignorar') return; if (k.retoque === 'apagar') { const v = [...e.voces].filter(x => !x.yendo); if (v.length) return void v.forEach(x => x.parar(k.cierre || 0)); } if (k.retoque === 'reiniciar') [...e.voces].forEach(v => v.parar(.04)); }
    const id = k.modo === 'azar' ? alAzar(k, e) : k.modo === 'secuencia' ? s[e.sec++ % s.length] : s[0];
    await voz(i, id, Object.assign(o, { cierre: k.cierre, rate: k.modo === 'azar' ? .96 + Math.random() * .08 : 1 }));
  }
  NY.audio = {
    teclaMusical, apagarTecla: apagarT, onTecla: null,
    suenaTecla: i => !!est[i] && est[i].voces.size > 0 || mu.sig === i,
    esperaTecla: i => mu.sig === i, onError: null,
    quedoEn: i => mu.i === i || mu.sig === i || !mu.pos[i] ? 0 : mu.pos[i].t, olvidarMusicas() { mu.pos = {}; },
    preparar: ids => Promise.allSettled(ids.map(id => Promise.all([blobT(id), nivelDe(id)]))),
    duracion: async (id, m) => m && m.dur || (await buffer(id)).duration,
    volTecla(i, v) { if (ctx) estT(i).voces.forEach(x => { if (x.yendo) return; const p = x.g.gain, t = ctx.currentTime, y = p.value; x.vol = v / 100; p.cancelScheduledValues(t); p.setValueAtTime(y, t); p.setTargetAtTime(x.vol, t, .08); }); },
    cargarTeclas: ids => Promise.allSettled([...new Set(ids.filter(Boolean))].map(async id => { if ((await blobT(id)).size <= GRANDE) await buffer(id); await nivelDe(id); })), medirNivel,
    iniciar, ponerVol, vol,
    get ctx() { return ctx; },
    despertar() { iniciar(); return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); },
    cargar: ids => Promise.allSettled([...new Set(ids.filter(Boolean))].map(buffer)),
    olvidar(id) { delete bufs[id]; delete regs[id]; delete urlsT[id]; delete niv[id]; },
    async sonar(id) { if (!id) return; const b = await buffer(id); return lanzar(b, gEf, false, await nivelYa(id)); },
    // Redoble: suena en bucle hasta soltar. El 'pedido' evita que quede colgado si se suelta antes de que cargue.
    async redoblar(id) { this.soltar(); const p = redoble = { v: null }; const b = await buffer(id), q = await nivelYa(id); if (redoble === p) p.v = lanzar(b, gEf, true, q); },
    soltar() { if (!redoble) return false; if (redoble.v) redoble.v.parar(.08); redoble = null; return true; },
    async tocar(id, loop) { this.pararMusica(); const p = musica = { v: null }; const b = await buffer(id), q = await nivelYa(id); if (musica === p) p.v = lanzar(b, gMu, loop, q); },
    pararMusica(t) { if (musica && musica.v) musica.v.parar(t || .9); musica = null; },
    cortar() { mu.sig = -1; Object.keys(est).forEach(i => apagarT(i, .2)); this.soltar(); this.pararMusica(.3); vivos.forEach(v => v.parar(.2)); },
    apagar(s) { mu.sig = -1; Object.keys(est).forEach(i => apagarT(i, s)); if (redoble) { if (redoble.v) redoble.v.parar(s); redoble = null; } this.pararMusica(s); vivos.forEach(v => v.parar(s)); },   // todo baja con fundido
    get sonando() { return vivos.size; },
    nivel() { if (!med) return 0; const d = new Float32Array(med.fftSize); med.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return m; },
    async salida(id) { iniciar(); if (ctx.setSinkId) await ctx.setSinkId(id || ''); },
  };
  NY.curva = curva;
})(window.NY);
