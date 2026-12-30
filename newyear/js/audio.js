// audio.js - Efectos, musica y redoble. Todo sale por un solo AudioContext, asi se elige el parlante una vez.
window.NY = window.NY || {};
(function (NY) {
  let ctx, gEf, gMu, med; const bufs = {}, vivos = new Set(); let musica = null, redoble = null;
  const vol = { efectos: 80, musica: 70, video: 100 }, curva = v => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.7);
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
  function ponerVol(v) { Object.assign(vol, v); if (ctx) { gEf.gain.setTargetAtTime(curva(vol.efectos), ctx.currentTime, .015); gMu.gain.setTargetAtTime(curva(vol.musica), ctx.currentTime, .04); } }
  const blobDe = async id => id[0] === '*' ? NY.dataBlob(NY.SONIDOS[id.slice(1)]) : (await NY.db.media(id)).blob;
  async function buffer(id) {
    if (!bufs[id]) bufs[id] = (async () => iniciar().decodeAudioData(await (await blobDe(id)).arrayBuffer()))();
    try { return await bufs[id]; } catch (e) { delete bufs[id]; throw e; }
  }
  function lanzar(b, destino, loop) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!loop; s.connect(g).connect(destino); s.start();
    const v = { parar(t) { t = t || .25; vivos.delete(v); g.gain.setTargetAtTime(0, ctx.currentTime, t / 4); try { s.stop(ctx.currentTime + t * 1.5); } catch (e) {} } };
    vivos.add(v); s.onended = () => vivos.delete(v); return v;
  }
  // ---- Teclas musicales (una_vez, loop, intro_loop, mantener, azar, secuencia), con volumen y fundidos por tecla
  const GRANDE = 6 * 1048576, regs = {}, urlsT = {}, est = {};           // los archivos grandes suenan en directo: decodificar un tema entero come mucha memoria
  const estT = i => est[i] || (est[i] = { voces: new Set(), loop: false, abajo: false, sec: 0, bolsa: [], ultimo: '', pedido: 0 });
  const blobT = id => regs[id] || (regs[id] = blobDe(id).catch(e => { delete regs[id]; throw e; }));
  const fund = (p, de, a, t, s) => { p.cancelScheduledValues(t); p.setValueAtTime(de, t); if (s > .02) p.linearRampToValueAtTime(a, t + s); else p.setValueAtTime(a, t); };
  async function voz(i, id, o) {                                         // o: { vol, loop, entrada, cierre, cuando, rate, entero, sigue() }
    const e = estT(i), bl = await blobT(id), directo = !o.entero && bl.size > GRANDE, b = directo ? null : await buffer(id);
    if (o.sigue && !o.sigue()) return null;                              // la soltaron o apagaron mientras cargaba
    const g = ctx.createGain(), f = ctx.createGain(), v = { g, vol: o.vol, fin: false }, t = Math.max(ctx.currentTime, o.cuando || 0); g.connect(f); f.connect(gEf); v.ini = t;   // g: volumen, fade in y apagado; f: fade out del final
    let sube = o.entrada, baja = o.loop ? 0 : o.cierre || 0;
    const fin = () => { if (v.fin) return; v.fin = true; clearTimeout(v.tm); clearInterval(v.vig); e.voces.delete(v); vivos.delete(v); if (!e.voces.size) e.loop = false; g.disconnect(); f.disconnect(); if (NY.audio.onTecla) NY.audio.onTecla(); };
    if (directo) {
      const el = new Audio(urlsT[id] || (urlsT[id] = URL.createObjectURL(bl))), m = ctx.createMediaElementSource(el); el.loop = !!o.loop; m.connect(g); el.onended = fin;
      v.ya = () => { el.pause(); m.disconnect(); fin(); }; el.play().catch(() => v.ya());
      if (baja > .02) v.vig = setInterval(() => { const q = el.duration - el.currentTime; if (!(q <= baja)) return; clearInterval(v.vig); fund(f.gain, 1, .0001, ctx.currentTime, Math.max(.03, q)); }, 50);
    } else {
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1; s.connect(g); s.onended = fin; s.start(t); v.dur = b.duration;
      const largo = b.duration / (o.rate || 1); if (baja > .02) { if (sube + baja > largo) { const r = largo / (sube + baja); sube *= r; baja *= r; } fund(f.gain, 1, .0001, t + largo - baja, baja); }   // si no entran los dos, se achican parejo
      v.ya = () => { try { s.stop(); } catch (x) {} fin(); };
    }
    fund(g.gain, sube > .02 ? .0001 : o.vol, o.vol, t, sube);
    v.parar = s => { if (v.fin || v.yendo) return; v.yendo = true; const a = ctx.currentTime; if (v.ini > a + .02) s = 0; if (!(s > .03)) return v.ya(); fund(g.gain, Math.max(.0001, g.gain.value), .0001, a, s); v.tm = setTimeout(v.ya, s * 1000 + 60); };
    e.voces.add(v); vivos.add(v); return v;
  }
  const apagarT = (i, s) => { const e = estT(i); e.loop = false; e.pedido++; [...e.voces].forEach(v => v.parar(s)); };
  function alAzar(k, e) {                                                // bolsa barajada: no repite seguido
    e.bolsa = e.bolsa.filter(x => k.sonidos.includes(x));
    if (!e.bolsa.length) { e.bolsa = k.sonidos.slice(); for (let n = e.bolsa.length - 1; n > 0; n--) { const j = Math.floor(Math.random() * (n + 1)); [e.bolsa[n], e.bolsa[j]] = [e.bolsa[j], e.bolsa[n]]; } if (e.bolsa.length > 1 && e.bolsa[e.bolsa.length - 1] === e.ultimo) e.bolsa.unshift(e.bolsa.pop()); }
    return e.ultimo = e.bolsa.pop();
  }
  async function teclaMusical(i, k, abajo, teclas) {
    iniciar(); const e = estT(i), o = { vol: k.vol / 100, entrada: k.entrada }, s = k.sonidos; e.abajo = abajo;
    if (!abajo) { if (k.modo !== 'mantener' || !e.loop) return false; apagarT(i, k.salida); return true; }
    if (!s.length) throw new Error('vacia');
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
    suenaTecla: i => !!est[i] && est[i].voces.size > 0,
    duracion: async (id, m) => m && m.dur || (await buffer(id)).duration,
    volTecla(i, v) { if (ctx) estT(i).voces.forEach(x => { if (!x.yendo) x.g.gain.setTargetAtTime(v / 100, ctx.currentTime, .03); }); },
    cargarTeclas: ids => Promise.allSettled([...new Set(ids.filter(Boolean))].map(async id => { if ((await blobT(id)).size <= GRANDE) await buffer(id); })),
    iniciar, ponerVol, vol,
    get ctx() { return ctx; },
    despertar() { iniciar(); return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); },
    cargar: ids => Promise.allSettled([...new Set(ids.filter(Boolean))].map(buffer)),
    olvidar(id) { delete bufs[id]; delete regs[id]; delete urlsT[id]; },
    async sonar(id) { if (!id) return; const b = await buffer(id); return lanzar(b, gEf); },
    // Redoble: suena en bucle hasta soltar. El 'pedido' evita que quede colgado si se suelta antes de que cargue.
    async redoblar(id) { this.soltar(); const p = redoble = { v: null }; const b = await buffer(id); if (redoble === p) p.v = lanzar(b, gEf, true); },
    soltar() { if (!redoble) return false; if (redoble.v) redoble.v.parar(.08); redoble = null; return true; },
    async tocar(id, loop) { this.pararMusica(); const p = musica = { v: null }; const b = await buffer(id); if (musica === p) p.v = lanzar(b, gMu, loop); },
    pararMusica(t) { if (musica && musica.v) musica.v.parar(t || .9); musica = null; },
    cortar() { Object.keys(est).forEach(i => apagarT(i, .2)); this.soltar(); this.pararMusica(.3); vivos.forEach(v => v.parar(.2)); },
    apagar(s) { Object.keys(est).forEach(i => apagarT(i, s)); if (redoble) { if (redoble.v) redoble.v.parar(s); redoble = null; } this.pararMusica(s); vivos.forEach(v => v.parar(s)); },   // todo baja con fundido
    get sonando() { return vivos.size; },
    nivel() { if (!med) return 0; const d = new Float32Array(med.fftSize); med.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return m; },
    async salida(id) { iniciar(); if (ctx.setSinkId) await ctx.setSinkId(id || ''); },
  };
  NY.curva = curva;
})(window.NY);
