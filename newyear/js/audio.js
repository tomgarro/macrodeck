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
  NY.audio = {
    iniciar, ponerVol, vol,
    get ctx() { return ctx; },
    despertar() { iniciar(); return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); },
    cargar: ids => Promise.allSettled([...new Set(ids.filter(Boolean))].map(buffer)),
    olvidar(id) { delete bufs[id]; },
    async sonar(id) { if (!id) return; const b = await buffer(id); return lanzar(b, gEf); },
    // Redoble: suena en bucle hasta soltar. El 'pedido' evita que quede colgado si se suelta antes de que cargue.
    async redoblar(id) { this.soltar(); const p = redoble = { v: null }; const b = await buffer(id); if (redoble === p) p.v = lanzar(b, gEf, true); },
    soltar() { if (!redoble) return false; if (redoble.v) redoble.v.parar(.08); redoble = null; return true; },
    async tocar(id, loop) { this.pararMusica(); const p = musica = { v: null }; const b = await buffer(id); if (musica === p) p.v = lanzar(b, gMu, loop); },
    pararMusica(t) { if (musica && musica.v) musica.v.parar(t || .9); musica = null; },
    cortar() { this.soltar(); this.pararMusica(.3); vivos.forEach(v => v.parar(.2)); },
    get sonando() { return vivos.size; },
    nivel() { if (!med) return 0; const d = new Float32Array(med.fftSize); med.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return m; },
    async salida(id) { iniciar(); if (ctx.setSinkId) await ctx.setSinkId(id || ''); },
  };
  NY.curva = curva;
})(window.NY);
