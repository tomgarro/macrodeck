// cabina.js - Lo que ve el que maneja la tecnica.
window.NY = window.NY || {};
NY.iniciarCabina = async function () {
  const { h, db, audio, mmss } = NY, canal = new BroadcastChannel('newyear'), $ = id => document.getElementById(id);
  document.body.className = 'es-cabina';
  let show, media = {}, minis = {}, motor, win = null, pant = null, tiempo = null, editando = false, sel = null, selTecla = -1, autoT = 0, autoFin = 0, bat = {}, apretadas = {}, ultGo = 0, huevo = [], avisoT, entro = Date.now(), salidaId = '', cola = Promise.resolve();
  const guardado = await db.leer('show').catch(() => null);
  for (const m of await db.todas().catch(() => [])) { const { blob, ...r } = m; media[m.id] = r; if (m.mini) minis[m.id] = m.mini; }
  show = guardado ? NY.normalizar(guardado) : NY.showNuevo();
  let pos = null; try { pos = JSON.parse(localStorage.getItem('ny_pos')); salidaId = localStorage.getItem('ny_salida') || ''; } catch (e) {}
  motor = new NY.Motor(show, pos); audio.ponerVol(show.vol);
  const nom = it => NY.nombreItem(it, media);
  let gt; const guardar = () => { clearTimeout(gt); gt = setTimeout(() => { gt = 0; db.guardar('show', JSON.parse(JSON.stringify(show))).catch(() => avisar('No se pudo guardar el show en esta compu', 1)); }, 300); };
  addEventListener('pagehide', () => { if (gt) db.guardar('show', JSON.parse(JSON.stringify(show))); });
  const avisar = (t, mal) => { const a = $('aviso'); a.textContent = t; a.className = mal ? 've mal' : 've'; clearTimeout(avisoT); avisoT = setTimeout(() => { a.className = ''; }, mal ? 7000 : 3000); };

  // ---------------- Salida al proyector
  const proxVideo = () => { const s = motor.siguiente(); return s && s.fase === 'unico' && s.it.media || ''; };
  let otra = 0;
  const volVideo = () => show.vol.video * show.vol.maestro / 100;           // la perilla es el volumen general: videos, musica y aplausos
  const estado = () => ({ de: 'cabina', t: 'estado', e: Object.assign(motor.escena(), otra ? { clave: motor.escena().clave + '#' + otra } : {}), tapa: motor.tapa, logo: motor.escena(null, ''), vol: volVideo(), pausa: pausado, desde: tiempo ? tiempo.a : 0, salida: salidaId, pre: proxVideo() });
  const emitir = () => canal.postMessage(estado());
  function abrirPantalla() {
    audio.despertar();
    if (win && !win.closed) { win.focus(); return completar(); }
    const abrir = s => { const o = s ? `popup,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}` : 'popup,width=960,height=540'; win = open('index.html?pantalla', 'ny_pantalla', o); if (!win) avisar('Chrome bloqueó la ventana: permití las ventanas emergentes', 1); };
    if (!window.getScreenDetails || !screen.isExtended) { abrir(); if (!screen.isExtended) avisar('No veo el proyector. En la compu elegí "extender" pantalla, no "duplicar"', 1); return; }
    getScreenDetails().then(d => abrir(d.screens.find(s => s !== d.currentScreen) || null), () => abrir());
  }
  // El navegador solo deja poner pantalla completa con un clic: el clic de aca se le "presta" a la otra ventana
  function completar() { if (win && !win.closed) { try { win.postMessage({ t: 'completa' }, { targetOrigin: location.protocol === 'file:' ? '*' : location.origin, delegate: 'fullscreen' }); } catch (e) { win.focus(); } } }
  // Una ventana del proyector que quedo abierta de una version anterior no entiende las ordenes nuevas: se recarga sola, una vez
  function actualizarPant() {
    viejaP = true; try { if (win && !win.closed) win.location.replace(new URL('index.html?pantalla', location.href).href); else win = open('index.html?pantalla', 'ny_pantalla'); } catch (e) {}
    avisar('Actualicé la ventana del proyector. Si no quedó en pantalla completa, tocá "Pantalla"');
    setTimeout(() => { if (pant && pant.v !== document.querySelector('meta[name="app-version"]').content) avisar('La ventana del proyector quedó con la versión anterior: cerrala y abrila de nuevo', 1); }, 8000);
  }
  const alTerminar = () => { const f = motor.item && motor.item.fin; if (f === 'seguir') hacer('go', true); else if (f === 'logo') { motor.tapa = 'logo'; pintar(); } };
  // Sin proyector (para mirar o ensayar), el video se reproduce con sonido en "Al aire". Con la ventana del proyector abierta, no: seria un segundo sonido
  let viejaP = false, pausado = false, llevando = false, irT = 0, irA2 = null, quieto = 0;   // control del video: pausado, arrastrando la barra
  let huboPant = false, vivo = null, movio = false, papel = null;      // movio: al recargar la pagina no arranca solo, por si el proyector sigue abierto
  function enVivo() {
    const e = motor.escena(), clave = estado().e.clave, va = movio && !huboPant && motor.item && e.k === 'video' && e.media;
    if (vivo && (!va || vivo.clave !== clave)) { vivo.v.onended = vivo.v.ontimeupdate = vivo.v.onerror = null; vivo.v.pause(); vivo.v.removeAttribute('src'); vivo.v.load(); vivo = null; }
    if (!va) return null;
    if (!vivo) {
      const pronto = listoV && listoV.clave === clave, v = pronto ? listoV.v : h('video.lleno', { playsInline: true }), yo = vivo = { v, clave, desde: tiempo ? tiempo.a : 0, dura: tiempo ? tiempo.d : 0 }; listoV = null; v.muted = false; v.loop = e.fin === 'loop';
      v.ontimeupdate = () => { if (Date.now() > quieto) tiempo = { a: v.currentTime, d: v.duration || 0 }; }; v.onended = () => { if (!motor.tapa) alTerminar(); }; v.onerror = () => avisar('Este video no se puede reproducir en esta compu', 1);
      db.url(e.media).then(async u => { if (vivo !== yo) return; if (salidaId && v.setSinkId) await v.setSinkId(salidaId).catch(() => {}); if (!pronto) v.src = u; const fin = yo.desde && yo.desde >= yo.dura - .2; if (yo.desde) v.currentTime = yo.desde; if (!motor.tapa && !pausado && !fin) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }, () => avisar('Falta el archivo de este video', 1));
    } else if (motor.tapa || pausado) vivo.v.pause(); else if (vivo.v.paused && vivo.v.src && !vivo.v.ended) vivo.v.play().catch(() => {});
    vivo.v.volume = NY.curva(volVideo()) * NY.curva(e.vol == null ? 100 : e.vol);
    return vivo.v;
  }
  // Con el proyector abierto, "Al aire" muestra el mismo video, mudo, al compas de lo que informa el proyector
  let refl = null;
  function reflejo() {
    const e = motor.escena(), clave = estado().e.clave, va = huboPant && motor.item && e.k === 'video' && e.media;
    if (refl && (!va || refl.clave !== clave)) { refl.v.pause(); refl.v.removeAttribute('src'); refl.v.load(); refl = null; }
    if (!va) return null;
    if (!refl) { const v = h('video.lleno', { playsInline: true }), yo = refl = { v, clave, salto: 0 }; v.muted = true; v.loop = e.fin === 'loop'; db.url(e.media).then(u => { if (refl === yo) v.src = u; }, () => avisar('Falta el archivo de este video', 1)); }
    return refl.v;
  }
  function acompasar(m) {
    if (!refl || m.clave !== refl.clave || refl.v.readyState < 1) return; const v = refl.v, dif = m.a - v.currentTime, ya = Date.now();
    if (Math.abs(dif) > (m.p ? .05 : .35)) { if (!v.seeking && (m.p || ya - refl.salto > 900)) { refl.salto = ya; v.currentTime = m.a; } } else v.playbackRate = m.p ? 1 : 1 + dif / 4;
    if (m.p) v.pause(); else if (v.paused) v.play().catch(() => {});
  }
  // La ventana del proyector se cerro de verdad (no una recarga): el video sigue aca, desde donde iba
  function sinPant() { if (pant) return; huboPant = false; monitores(); }
  // ---- Control del video, solo en la cabina
  const esVideo = () => !!(motor.item && motor.escena().k === 'video' && motor.escena().media), hayVideo = () => esVideo() && !!(tiempo && tiempo.d);
  const porArrancar = () => esVideo() && !movio && !huboPant;                 // recien recargada la pagina
  function arrancar() { movio = true; entro = Date.now(); festejar(); monitores(); }
  function mandarIr() { irT = 0; if (irA2 == null) return; const a = irA2; irA2 = null; if (vivo) { vivo.v.currentTime = a; if (!pausado && !motor.tapa && vivo.v.paused) vivo.v.play().catch(() => {}); } else canal.postMessage({ de: 'cabina', t: 'ir', clave: estado().e.clave, a }); }
  function saltar(a, ya) { if (!hayVideo()) return; a = Math.max(0, Math.min(tiempo.d - .1, a)); tiempo = { a, d: tiempo.d }; quieto = Date.now() + 250; irA2 = a; if (ya) { clearTimeout(irT); mandarIr(); } else if (!irT) irT = setTimeout(mandarIr, 120); relojes(); }
  function pausar() { if (porArrancar()) return arrancar(); if (!hayVideo()) return; if (!pausado && tiempo.a >= tiempo.d - .15) return saltar(0, true); pausado = !pausado; emitir(); enVivo(); relojes(); }
  function mandos() {
    const c = $('mandos'), b = $('v-ir'), es = esVideo(), ini = porArrancar(), t = !hayVideo(), q = tiempo && tiempo.d ? tiempo : { a: 0, d: 0 }; c.classList.toggle('no', !es); if (!es) return; const fin = !t && !pausado && q.a >= q.d - .15;
    $('v-pausa').disabled = t && !ini; $('v-menos').disabled = $('v-mas').disabled = b.disabled = t; $('v-pausa').textContent = fin ? '↻' : pausado || ini ? '▶' : '❚❚'; $('v-pausa').title = fin ? 'Ver de nuevo' : ini ? 'Reproducir' : pausado ? 'Seguir' : 'Pausar'; $('v-pausa').setAttribute('aria-label', $('v-pausa').title);
    if (!llevando) { b.max = q.d || 1; b.value = q.a; } b.style.setProperty('--p', (q.d ? 100 * q.a / q.d : 0) + '%'); $('v-tiempo').textContent = mmss(q.a) + ' / ' + mmss(q.d);
  }
  function festejar() { const g = !!motor.escena().gana; papel = g && !huboPant ? NY.confeti(640, c => c === papel) : null; return g; }
  canal.onmessage = ({ data: m }) => {
    if (m.de !== 'pantalla') return;
    if (m.t === 'hola') { emitir(); setTimeout(chips, 50); }
    else if (m.t === 'vivo') { const antes = !!pant; pant = Object.assign(m, { ts: Date.now() }); huboPant = true; if (!antes) { emitir(); monitores(); } chips(); if (!viejaP && m.v !== document.querySelector('meta[name="app-version"]').content) actualizarPant(); }
    else if (m.t === 'chau') { pant = null; chips(); setTimeout(sinPant, 2500); setTimeout(() => { if (!pant && motor.inicio) avisar('Se cerró la ventana del proyector', 1); }, 2500); }
    else if (m.t === 'tiempo') { if (m.clave && m.clave !== estado().e.clave) return; if (Date.now() > quieto) tiempo = { a: m.a, d: m.d }; acompasar(m); relojes(); }
    else if (m.t === 'error') avisar(m.txt, 1);
    else if (m.t === 'fin' && m.clave === estado().e.clave && !motor.tapa) alTerminar();
    else if (m.t === 'tecla') teclaPc(m.key, m.abajo, m.rep);
  };

  // ---------------- Acciones
  function alEntrar() {                                       // sonidos que van pegados a cada momento
    movio = true; pausado = llevando = false; irA2 = null; quieto = 0; clearTimeout(autoT); autoFin = 0; tiempo = null; entro = Date.now(); audio.soltar();
    const it = motor.item, f = motor.fase;
    const falla = () => avisar('Un sonido de este momento no carga', 1);
    if (f === 'redoble') { audio.pararMusica(.3); audio.redoblar('*redoble').catch(falla); if (+it.seg > 0) { autoFin = Date.now() + it.seg * 1000; autoT = setTimeout(() => motor.fase === 'redoble' && hacer('go', true), it.seg * 1000); } return; }
    const gana = festejar();      // sin proyector, el confeti se ve en "Al aire"
    if (gana) { if (it.musica) audio.tocar(it.musica, true).catch(falla); else audio.pararMusica(.3); return; }      // un ganador entra sin sonido propio: los efectos los toca quien maneja la cabina
    if (f === 'voto') return;
    if (it && it.musica && it.tipo !== 'premio') audio.tocar(it.musica, it.tipo !== 'musica' || it.bucle !== false).catch(falla); else audio.pararMusica();
  }
  function hacer(a, solo) {
    const antes = motor.item ? motor.item.id + motor.fase : '', r0 = motor.votos && motor.votos.ronda;
    if (a === 'go') { if (!solo) { if (Date.now() - ultGo < 350) return; ultGo = Date.now(); } const ok = motor.go(); if (motor.aviso) avisar(motor.aviso, !ok); if (!ok) return pintar(); }
    else if (a === 'volver') { if (!motor.volver()) return; }
    else if (a === 'negro' || a === 'logo') motor.taparCon(a);
    else if (a === 'cortar') { audio.cortar(); clearTimeout(autoT); autoFin = 0; motor.tapa = 'logo'; avisar('Todo cortado. GO sigue con lo próximo, Volver retoma lo que estaba'); }
    const ahora = motor.item ? motor.item.id + motor.fase : '';
    if (antes !== ahora) alEntrar(); else if (motor.votos && motor.votos.ronda !== r0) entro = Date.now();
    pintar();
  }
  function irA(i) { motor.ir(i); otra++; if (!motor.inicio) motor.inicio = Date.now(); alEntrar(); pintar(); }
  // Cada debate es entre dos: VOT A suma al primero y VOT B al segundo. Las musicales siguen sonando. Con mas candidatos, el resto se suma con los botones + de la cabina
  const cualVoto = i => ({ votoA: 0, votoB: 1 })[show.teclas[i].accion];
  const votado = i => { if (motor.fase !== 'voto' || motor.tapa) return null; return motor.votos.cands[cualVoto(i)] || null; };
  // Una tecla del Macrodeck (0..9), venga del equipo, del teclado o del mouse
  function tecla(i, abajo) {
    if (abajo === !!apretadas[i]) return; apretadas[i] = abajo;
    const k = show.teclas[i]; audio.despertar(); marcar();
    // Las de sonido actuan al SOLTAR: apretada, la perilla es el volumen de esa tecla, y si se giro, soltar no prende ni apaga. 'Mantener' suena mientras se aprieta
    if (k.accion === 'musical' && k.modo !== 'mantener') { if (abajo) { agarrar(i); return; } const g = perI === i && perGiro; soltarPer(i); if (g) return; abajo = true; }
    else if (k.accion === 'musical') { if (abajo) agarrar(i); else soltarPer(i); }
    if (k.accion === 'musical') { audio.teclaMusical(i, k, abajo, show.teclas).then(solto => { if (solto && k.alSoltar) sonar(k.alSoltar); marcar(); espejo(); }, x => avisar(x.message === 'vacia' ? 'Esa tecla no tiene sonido: elegilo en Editar' : 'Ese sonido no carga', 1)); }
    if (!abajo) return;
    if (cualVoto(i) != null) { if (votado(i)) { motor.votar(cualVoto(i), 1); pintar(); } else avisar(motor.fase === 'voto' ? 'La pantalla está en negro: volvé antes de votar' : 'Esa tecla suma votos solo en la votación'); return; }
    if (k.accion === 'musical') { if (k.sonidos.some(x => /grillos/.test(x))) { huevo = huevo.filter(t => Date.now() - t < 5000).concat(Date.now()); if (huevo.length >= 3) { huevo = []; canal.postMessage({ de: 'cabina', t: 'huevo' }); } } }
    else if (k.accion === 'callar') { audio.apagar(k.salida == null ? 1.5 : k.salida); marcar(); espejo(); }                     // la filmina queda como esta
    else if (k.accion === 'comodin') sonar(motor.item && motor.item.comodin || k.sonido);
    else if (k.accion !== 'nada') hacer(k.accion);
  }
  const sonar = id => id ? audio.sonar(id).catch(() => avisar('Ese sonido no carga', 1)) : avisar('Esa tecla no tiene sonido');
  const soltarTodo = () => { apretadas = {}; soltarPer(perI); audio.soltar(); show.teclas.forEach((k, i) => { if (k.accion === 'musical' && k.modo === 'mantener') audio.apagarTecla(i, .1); }); if (motor.fase === 'redoble' && !motor.tapa) audio.redoblar('*redoble').catch(() => {}); marcar(); };   // se corto el Bluetooth o la ventana perdio el foco: nada queda colgado
  const PC = { ' ': 0, Enter: 0, ArrowRight: 0, PageDown: 0, ArrowLeft: 1, PageUp: 1, '.': 2, b: 2, l: 3, q: 0, w: 1, e: 2, r: 3, t: 4, a: 5, s: 6, d: 7, f: 8, g: 9 };
  function teclaPc(key, abajo, rep) { if (rep) return; const i = PC[key.length === 1 ? key.toLowerCase() : key]; if (key === 'Escape') { if (abajo) hacer('cortar'); return true; } if (i == null) return false; const fijas = { 0: 'go', 1: 'volver', 2: 'negro', 3: 'logo' }; if (key.length > 1 || ' .bl'.includes(key.toLowerCase())) { if (abajo) hacer(fijas[i]); } else tecla(i, abajo); return true; }
  const escribiendo = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range');
  addEventListener('keydown', ev => { if (ev.ctrlKey || ev.metaKey || ev.altKey || escribiendo(ev.target) || document.querySelector('dialog[open]')) return; if ((ev.key === ' ' || ev.key === 'Enter') && editando && ev.target.closest('button')) return; if (teclaPc(ev.key, true, ev.repeat)) ev.preventDefault(); });
  addEventListener('keyup', ev => { if (!escribiendo(ev.target)) { if (PC[ev.key.toLowerCase()] != null && ev.key.length === 1 && ev.key !== ' ') teclaPc(ev.key, false); if (ev.key === ' ' && !editando) ev.preventDefault(); } });
  addEventListener('blur', soltarTodo);

  // ---------------- Macrodeck
  // La perilla (0 a 255): sin tecla apretada es el volumen general; con una tecla de sonido apretada, el de esa tecla (0 a 150).
  // Al cambiar de una a otra no salta ni hay que buscar el punto: parte del valor que habia y reparte el recorrido que queda hasta cada tope.
  let maeT = 0, perV = -1, perI = -1, perGiro = false, ancla = null, anclaM = null;
  const reparte = (a, v, max) => v <= a.v ? (a.v ? a.x * v / a.v : 0) : a.x + (max - a.x) * (v - a.v) / (255 - a.v);
  function agarrar(i) { perI = i; perGiro = false; ancla = perV < 0 ? null : { v: perV, x: show.teclas[i].vol }; }
  function soltarPer(i) { if (perI !== i || i < 0) return; if (perGiro) { anclaM = { v: perV, x: show.vol.maestro }; guardar(); if (editando) editor(); } perI = -1; perGiro = false; marcar(); espejo(); }
  function perilla(v) {
    perV = v; if (perI < 0 && (v === 0 || v === 255)) anclaM = null;           // en un tope la perilla y el general vuelven a coincidir
    if (perI < 0) return maestro(Math.round(anclaM ? reparte(anclaM, v, 100) : v / 2.55));
    const k = show.teclas[perI]; if (!ancla) ancla = { v, x: k.vol };
    if (!perGiro && Math.abs(v - ancla.v) < 6) return;                     // un temblor no cuenta como giro
    perGiro = true; k.vol = Math.round(reparte(ancla, v, 150)); audio.volTecla(perI, k.vol); marcar(); espejo();
  }
  function maestro(v) { show.vol.maestro = v; $('v-maestro').value = v; audio.ponerVol(show.vol); guardar(); espejo(); if (!maeT) maeT = setTimeout(() => { maeT = 0; emitir(); enVivo(); }, 40); }
  const mesa = new NY.Mesa({
    corte: soltarTodo, lista: () => pintar(), tecla, estado: (e, d) => { chips(); if (e === 'desconectado' && d) avisar('Macrodeck: ' + d, 1); if (e === 'conectado') avisar('Macrodeck conectado'); },
    perilla,
    atajo: n => { const b = atajos()[n]; if (b) irA(b.i); }, tracker: () => avisar('Hay un Initiative Tracker prendido: apagalo, se queda con las teclas C2, D2 y E2', 1),
  });
  mesa.teclas = show.teclas;
  const atajos = () => { const b = show.items.map((it, i) => ({ it, i })).filter(x => x.it.tipo === 'bloque'); return (b.length ? [{ it: { titulo: 'Inicio' }, i: 0 }, ...b] : []).slice(0, 10); };
  function espejo() {
    const it = motor.item, s = motor.siguiente(), v = motor.fase === 'voto' && !motor.tapa, n = it ? nom(it) : motor.fin ? 'FIN' : 'NEW YEAR', at = atajos(), sig = s ? (s.it === it ? NY.FASES[s.fase] : nom(s.it)) : 'Fin';
    const leds = show.teclas.map((k, i) => cualVoto(i) != null ? (votado(i) ? 2 : 0) : k.accion === 'musical' ? (audio.suenaTecla(i) ? 1 : 0) : k.accion === 'go' ? (motor.fin ? 0 : 2) : k.accion === motor.tapa ? 1 : apretadas[i] ? 1 : 0);
    let a = 0; at.forEach((x, k) => { if (x.i <= motor.i) a = k; });
    mesa.mostrar({ leds, oled: [n, perGiro && perI >= 0 ? 'VOL ' + show.teclas[perI].vol + '%' : motor.tapa ? '* ' + motor.tapa : v ? 'VOTAR' : NY.FASES[motor.fase] || 'al aire', 'SIGUE:', sig], titulo: v ? motor.votos.cands.map((c, i) => NY.LETRAS[i] + ':' + c.v).join('  ') : 'Sigue: ' + (s ? nom(s.it) : 'fin'), atajos: at.map(x => x.it.titulo), atajo: a, bat: bat.n, cargando: bat.c, vol: Math.round(show.vol.maestro) });
  }

  // ---------------- Dibujo
  function pintar() {
    try { localStorage.setItem('ny_pos', JSON.stringify(motor.guardarPos())); } catch (e) {}
    emitir(); monitores(); lista(); voto(); marcar(); relojes(); espejo(); chips();
  }
  // Sin proyector, "Al aire" hace el mismo pase que se ve en la sala. Con el proyector abierto cambia al toque: ahi lo que importa es la respuesta
  const pase = NY.pasador(); let aireClave = null, pasando = '', listoV = null;      // listoV: el video que entra, ya con su primer cuadro
  function monitores() {
    const e = motor.escena(), clave = estado().e.clave, caja = $('aire'), viejo = caja.querySelector('.pan');
    if (pasando === clave && !motor.tapa) { siguiente(); return; }
    if (huboPant || !movio || motor.tapa || !viejo || clave === aireClave || caja.dataset.tapa) { pasando = ''; pase.soltar(clave !== aireClave); aireClave = clave; caja.dataset.tapa = motor.tapa || ''; monitorear(); if (!motor.tapa) encima(); return; }
    pasando = clave; siguiente(); if (pase.caja.parentNode !== caja) caja.append(pase.caja);
    primerCuadro(e).then(nuevo => {
      if (pasando !== clave) return; listoV = nuevo.video ? { clave, v: nuevo.video } : null;
      return pase.pasar(viejo, nuevo, e, () => { pasando = ''; aireClave = clave; monitorear(); encima(); const l = [...caja.querySelectorAll('.pan img')].map(i => i.lista).filter(Boolean), t = ms => new Promise(ok => setTimeout(ok, ms)); return Promise.all([t(90), Promise.race([Promise.all(l), t(900)])]); }, () => {}, false, true);
    });
  }
  function encima() { if (papel) pase.caja.append(papel); $('aire').append(pase.caja); }
  async function primerCuadro(e) {
    const p = NY.dibujar(e, e.k === 'video' ? {} : { mini: true, minis }), v = p.video, tope = ms => new Promise(ok => setTimeout(ok, ms));
    if (v) try { v.muted = true; v.src = await db.url(e.media); await Promise.race([new Promise(ok => { v.onloadeddata = ok; }), tope(1500)]); await Promise.race([new Promise(ok => { v.onseeked = ok; v.currentTime = .001; }), tope(400)]); } catch (x) {}
    else await Promise.race([Promise.all([...p.querySelectorAll('img')].map(i => i.lista || i.decode().catch(() => {}))), tope(800)]);
    return p;
  }
  function monitorear() {
    const op = { mini: true, minis };
    const aire = motor.tapa === 'negro' ? { k: 'negro' } : motor.tapa === 'logo' ? motor.escena(null, '') : motor.escena();
    const v = enVivo() || reflejo(), tapado = !!motor.tapa;
    if (v) { let p = $('aire').querySelector('.vivo'); if (!p || !p.contains(v)) { p = NY.dibujar(motor.escena(), op); p.classList.add('vivo'); p.replaceChildren(v); $('aire').replaceChildren(p); if (vivo && v.src && !tapado && !pausado) v.play().catch(() => {}); } [...$('aire').children].slice(1).forEach(x => x.remove()); if (tapado) $('aire').append(NY.dibujar(aire, op)); }      // el video no se saca de la pagina mientras corre: se frenaria
    else {
      $('aire').replaceChildren(NY.dibujar(aire, op)); const e = motor.escena();
      if (!movio && !huboPant && !tapado && motor.item && e.k === 'video' && e.media) $('aire').append(h('button.repro', { title: 'Reproducir acá', onclick: arrancar }, '▶'));      // recien recargada la pagina
    }
    siguiente();
  }
  function siguiente() {
    const s = motor.siguiente(), op = { mini: true, minis };
    $('sigue').replaceChildren(s ? NY.dibujar(motor.escena(s.it, s.fase, false), op) : NY.dibujar(motor.escena(null, ''), op));
    $('aire-n').textContent = motor.item ? nom(motor.item) + (NY.FASES[motor.fase] ? ' · ' + NY.FASES[motor.fase] : '') : motor.fin ? 'Fin del show' : 'Antes de empezar';
    $('sigue-n').textContent = s ? nom(s.it) + (NY.FASES[s.fase] ? ' · ' + NY.FASES[s.fase] : '') : 'No queda nada';
    $('nota').textContent = [horario(), motor.item && motor.item.nota].filter(Boolean).join(' · '); $('go').disabled = motor.fin;
  }
  // Hora a la que toca cada filmina segun el plan. Un video dura lo que dura; los de ganador y nominados son cortos y quedan en pantalla mientras sube o se debate, asi que vale el plan. Una que falta reserva su plan hasta que llegue; una opcional que falta no cuenta y su tiempo pasa al cierre, asi el total no cambia
  const planDe = it => { const m = media[it.media]; const v = it.clase === 'video' && !it.base && m && m.dur ? Math.ceil((m.dur + .9) / 5) * 5 : 0, p = +it.plan || 0; return v && it.rol !== 'ganador' && !it.crono ? v : Math.max(v, p); };
  function horario(i = motor.i, fase = motor.fase, corto = false) {
    const it = show.items[i]; if (!show.total || !it) return '';
    const suma = (a, b) => { let t = 0; for (let i = a; i < b; i++) { const it = show.items[i]; if (!it.opc || !motor.vacia(it)) t += it.tipo === 'premio' ? (it.planes || [0, 0])[0] + (it.planes || [0, 0])[1] : planDe(it); } return t; };
    const n = show.items.length, c = show.items.findIndex(x => x.cierre), fin = i => show.total - suma(i, n);      // el colchon (cierre) absorbe la diferencia: lo que va despues se cuenta desde el final
    let t = c >= 0 && i > c ? Math.max(suma(0, i), fin(i)) : suma(0, i); if (it.tipo === 'premio' && it.planes) { if (fase === 'ganador') t += it.planes[0]; if (!corto) return 'Entra ' + mmss(t) + ' · Sale ' + mmss(t + it.planes[fase === 'ganador' ? 1 : 0]); }
    if (corto) return mmss(t);
    return 'Entra ' + mmss(t) + ' · Sale ' + mmss(it.cierre ? Math.max(t + planDe(it), fin(i + 1)) : t + planDe(it));
  }
  // Un renglon de la lista por filmina, con su numero: la votacion y el ganador de un debate son dos
  function renglones() {
    return show.items.flatMap((it, i) => {
      const va = i === motor.i;
      if (it.tipo === 'premio' && it.nums) return ['voto', 'ganador'].map((f, k) => ({ it, i, num: it.nums[k], tit: it.titulo + ' · ' + NY.FASES[f], que: 'La arma la app', hora: horario(i, f, true), mini: minis[(it.placas || {})[f]], va: va && motor.fase === f, ya: i < motor.i || (va && f === 'voto' && motor.fase === 'ganador') }));
      if (it.tipo !== 'filmina') return [{ it, i, tit: nom(it), que: NY.TIPOS[it.tipo] + (it.voto ? ' con votación' : ''), va, ya: i < motor.i }];
      const b = it.media ? it : it.base ? motor.baseDe(i) : null, no = motor.vacia(it);
      return [{ it, i, num: it.num, tit: it.nombre || (it.base ? 'BASE' : 'Filmina'), que: b ? { video: 'Video', imagen: 'Imagen' }[b.clase] : it.base ? 'Logo' : it.opc ? 'Opcional, no está' : 'No está: se saltea', vid: b && b.clase === 'video', hora: no ? '' : horario(i, '', true), mini: b && minis[b.media], va, ya: i < motor.i }];
    });
  }
  function lista() {
    const ul = $('lista'), y = ul.scrollTop;
    ul.replaceChildren(...renglones().map(({ it, i, num, tit, que, vid, hora, mini, va, ya }) => h('li' + (it.tipo === 'bloque' ? '.bloque' : '') + (num != null ? '.num' : '') + (va ? '.va' : ya ? '.ya' : '') + (editando && sel === it.id ? '.sel' : ''), { draggable: editando, 'data-i': i, ondragstart: e => { e.dataTransfer.setData('text/ny', i); e.dataTransfer.effectAllowed = 'move'; }, ondragover: e => { if (e.dataTransfer.types.includes('text/ny')) { e.preventDefault(); e.currentTarget.classList.add('cae'); } }, ondragleave: e => e.currentTarget.classList.remove('cae'), ondrop: e => { const d = e.dataTransfer.getData('text/ny'); if (d !== '') { e.preventDefault(); e.stopPropagation(); mover(+d, i); } } },
      h('button', { onclick: () => { if (editando) { sel = it.id; selTecla = -1; lista(); editor(); } else if (it.tipo === 'filmina' && motor.vacia(it)) avisar('La filmina ' + it.num + ' no está cargada: el show la saltea'); else if (it.tipo !== 'bloque') preguntar(`¿Saltar a "${nom(it)}"?`, 'Saltar', () => irA(i)); } }, num != null && h('b', String(num)), num != null && h('div.mini' + (vid ? '.vid' : ''), mini && h('img', { src: mini, alt: '' })), h('small', [que, hora].filter(Boolean).join(' · ')), h('span', { title: tit }, tit), falta(it) && h('i.falta-i', { title: falta(it) }, '!')))));
    if (!show.items.length) ul.append(h('li.vacia', 'Todavía no hay nada. Abrí "Editar" para agregar momentos o cargar un show.'));
    ul.scrollTop = y; if (!editando) { const v = ul.querySelector('.va'); if (v) { const a = v.offsetTop - ul.offsetTop; if (a < ul.scrollTop + 60 || a > ul.scrollTop + ul.clientHeight - 140) ul.scrollTop = a - ul.clientHeight / 3; } }
  }
  function falta(it) {
    const no = id => id && id[0] !== '*' && !media[id];
    if (it.tipo === 'filmina') return no(it.media) ? 'Falta un archivo' : !it.media && !it.base && !it.opc ? 'No está cargada' : '';
    if (['video', 'imagen'].includes(it.tipo) && !it.media) return 'Falta elegir el archivo';
    if (no(it.media) || no(it.musica) || no(it.comodin) || no(it.foto) || no(it.fondo) || Object.values(it.placas || {}).some(no)) return 'Falta un archivo';
    if (it.tipo === 'premio' && !it.voto && !it.ganador) return 'Falta el ganador';
    if (it.tipo === 'premio' && it.voto && it.cands.length < 2) return 'Para votar hacen falta 2 o más';
    if (it.tipo === 'premio' && it.voto && it.cands.length > NY.LETRAS.length) return 'Se votan hasta ' + NY.LETRAS.length;
    return '';
  }
  function voto() {
    const p = $('voto'), v = motor.fase === 'voto' ? motor.votos : null; p.hidden = !v; if (!v) return;
    p.replaceChildren(h('div.cab', h('b', v.ronda > 1 ? 'Desempate, ronda ' + v.ronda : 'Votación'), h('span', v.orden.length + ' votos · Volver deshace el último')), ...v.cands.map((c, i) => h('div.cand', h('b', NY.LETRAS[i]), h('span', c.n), h('button', { 'aria-label': 'Restar', onclick: () => { motor.votar(i, -1); pintar(); } }, '−'), h('em', String(c.v)), h('button', { 'aria-label': 'Sumar', onclick: () => { motor.votar(i, 1); pintar(); } }, '+'))));
  }
  function marcar() {
    const v = motor.fase === 'voto' && !motor.tapa;
    $('teclas').querySelectorAll('.tk').forEach((b, i) => { b.classList.toggle('on', !!apretadas[i] || show.teclas[i].accion === motor.tapa || audio.suenaTecla(i)); b.classList.toggle('espera', audio.esperaTecla(i)); const donde = audio.quedoEn(i); b.querySelector('small').textContent = 'ABCDE'[i % 5] + (i < 5 ? 1 : 2) + (donde && show.teclas[i].retoma === 'si' ? ' · sigue en ' + mmss(donde) : ''); b.classList.toggle('sel', editando && selTecla === i); const c = v && votado(i); b.classList.toggle('vota', !!c); b.querySelector('span').textContent = perGiro && perI === i ? 'Volumen ' + show.teclas[i].vol + ' %' : c ? NY.LETRAS[cualVoto(i)] + ' · ' + c.n : show.teclas[i].nombre; });
  }
  function teclado() {
    $('teclas').replaceChildren(...show.teclas.map((k, i) => { const b = h('button.tk', { onpointerdown: e => { if (editando) return; b.setPointerCapture(e.pointerId); tecla(i, true); }, onpointerup: () => !editando && tecla(i, false), onpointercancel: () => !editando && tecla(i, false), onclick: () => { if (editando) { selTecla = i; sel = null; lista(); editor(); marcar(); } } }, h('small', 'ABCDE'[i % 5] + (i < 5 ? 1 : 2)), NY.icono(k.icono), h('span', k.nombre)); return b; })); marcar();
  }
  // Cuenta regresiva de los debates: solo en la cabina, muda, y no mueve nada sola. Pasada la hora sigue contando en positivo
  function debate() {
    const e = $('debate'), it = motor.item, s = it && it.tipo === 'filmina' && +it.crono || 0; e.hidden = !s; if (!s) return;
    const q = s - (Date.now() - entro) / 1000, r = Math.ceil(q); e.lastChild.textContent = r >= 0 ? mmss(r) : '+' + mmss(-r); e.className = r <= 10 ? 'ya' : r <= 30 ? 'casi' : '';
  }
  function relojes() {
    debate();
    $('crono').textContent = mmss(motor.inicio ? (Date.now() - motor.inicio) / 1000 : 0); $('hora').textContent = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    const vid = hayVideo(); let t = mmss((Date.now() - entro) / 1000), p = 0;
    if (vid) { t = pausado ? 'EN PAUSA' : 'quedan ' + mmss(tiempo.d - tiempo.a); p = tiempo.a / tiempo.d; } else if (autoFin) { const q = Math.max(0, autoFin - Date.now()); t = 'sale en ' + Math.ceil(q / 1000); p = 1 - q / (motor.item.seg * 1000); }
    $('aire-t').textContent = motor.item ? t : ''; $('aire-p').style.width = 100 * p + '%'; mandos(); $('aire-t').classList.toggle('ojo', !!vid && (pausado || tiempo.d - tiempo.a < 10));
  }
  setInterval(() => { relojes(); $('vu').style.width = Math.min(100, audio.nivel() * 110) + '%'; }, 200);
  setInterval(() => { if (pant && Date.now() - pant.ts > 6000) { pant = null; chips(); } espejo(); }, 1500);
  function chips() {
    const c = (id, cls, t) => { const e = $(id); e.className = 'chip ' + cls; e.querySelector('span').textContent = t; };
    c('c-pant', !pant ? 'mal' : pant.completa ? 'ok' : 'warn', !pant ? 'Abrir pantalla' : pant.completa ? 'Pantalla lista' : 'Pantalla: poner completa');
    const e = mesa.t.estado; c('c-mesa', e === 'conectado' ? 'ok' : e === 'desconectado' ? 'mal' : 'warn', e === 'conectado' ? 'Macrodeck' + (mesa.bat >= 0 ? ' ' + mesa.bat + '%' : '') : e === 'desconectado' ? 'Conectar Macrodeck' : 'Buscando…');
    $('c-bat').hidden = bat.n == null; if (bat.n != null) c('c-bat', bat.c ? 'ok' : bat.n < 30 ? 'mal' : 'warn', bat.n + '%' + (bat.c ? ' cargando' : ' sin cargador'));
  }
  if (navigator.getBattery) navigator.getBattery().then(b => { const f = () => { bat = b.level === 1 && b.charging && b.dischargingTime === Infinity && b.chargingTime === 0 ? { n: 100, c: true } : { n: Math.round(b.level * 100), c: b.charging }; chips(); }; b.onlevelchange = b.onchargingchange = f; f(); }).catch(() => {});
  let lock; const despierta = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch (e) {} }; document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && despierta()); despierta();
  function preguntar(t, si, f) { const d = h('dialog', h('p', t), h('div.fila', h('button', { onclick: () => d.close() }, 'Cancelar'), h('button.primario', { onclick: () => { d.close(); f(); } }, si))); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); }

  // ---------------- Edicion
  function mover(a, b) { const id = motor.item && motor.item.id, [x] = show.items.splice(a, 1); show.items.splice(b, 0, x); reubicar(id); cambio(); }
  const reubicar = id => { if (id) { const i = show.items.findIndex(x => x.id === id); motor.i = i < 0 ? Math.min(motor.i, show.items.length - 1) : i; if (i < 0) motor.entrar(motor.i); } };
  function cambio() { guardar(); pintar(); }
  const campo = (t, el) => h('label', h('span', t), el);
  const texto = (o, k, ph, max) => h('input', { type: 'text', value: o[k] || '', placeholder: ph || '', maxlength: max || 120, oninput: e => { o[k] = e.target.value; cambio(); } });
  const lineas = (val, f, ph) => h('textarea', { rows: 4, placeholder: ph, value: val, oninput: e => { f(e.target.value.split('\n').map(x => x.trim()).filter(Boolean)); cambio(); } });
  const INT = { '*risas': 'Risas', '*aplausos': 'Aplausos', '*redoble': 'Redoble', '*chan': 'Chan', '*grillos': 'Grillos', '*trombon': 'Trombón triste', '*fanfarria': 'Fanfarria', '*musica': 'Música de entrada' };
  function elegir(o, k, tipos, vacio, alCambiar) {
    const aud = tipos.includes('audio'), s = h('select', { onchange: async e => { if (e.target.value === '+') { const f = await pedirArchivos(tipos.map(t => ({ video: 'video/*', imagen: 'image/*', audio: 'audio/*' })[t]).join(',')); const [x] = await sumar(f); if (x) o[k] = x.id; } else o[k] = e.target.value; if (aud && o[k]) audio.cargar([o[k]]); (alCambiar || (() => {}))(); cambio(); editor(); } },
      h('option', { value: '' }, vacio), aud && Object.keys(INT).map(x => h('option', { value: x }, INT[x])), Object.values(media).filter(m => tipos.includes(m.tipo)).map(m => h('option', { value: m.id }, m.nombre)), h('option', { value: '+' }, 'Elegir un archivo…')); s.value = o[k] || ''; if (o[k] && !s.value) s.append(h('option', { value: o[k], selected: true }, 'Falta este archivo')); return s;
  }
  const pedirArchivos = (acc, multi, carpeta) => new Promise(ok => { const i = h('input', { type: 'file', accept: acc || '', hidden: true }); i.multiple = !!multi; if (carpeta) i.webkitdirectory = true; i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; document.body.append(i); i.click(); });
  async function sumar(files) { const ok = []; for (const f of files) { avisar('Cargando ' + f.name + '…'); try { const x = await NY.meter(f), { blob, ...r } = x; media[x.id] = r; if (x.mini) minis[x.id] = x.mini; ok.push(r); } catch (e) { avisar(f.name + ': ' + e.message, 1); } } if (ok.length === files.length && ok.length) avisar(ok.length > 1 ? ok.length + ' archivos cargados' : 'Archivo cargado'); return ok; }
  const aItems = ms => ms.filter(m => m.tipo !== 'audio').map(m => Object.assign(NY.itemNuevo(m.tipo), { nombre: m.nombre, media: m.id }));
  const insertar = its => { if (!its.length) return; const p = show.items.findIndex(x => x.id === sel), id = motor.item && motor.item.id; show.items.splice(p < 0 ? show.items.length : p + 1, 0, ...its); reubicar(id); sel = its[its.length - 1].id; selTecla = -1; cambio(); editor(); };
  function editor() {
    const p = $('editor'); if (!editando) return; const it = show.items.find(x => x.id === sel), k = show.teclas[selTecla], q = [];
    if (it) {
      const i = show.items.indexOf(it); q.push(h('h2', NY.TIPOS[it.tipo]));
      if (['video', 'imagen', 'musica', 'negro'].includes(it.tipo)) q.push(campo('Nombre en la lista', texto(it, 'nombre', nom(it))));
      if (it.tipo === 'filmina') q.push(campo('Nombre (lo ve solo la cabina)', texto(it, 'nombre')), campo('Archivo de la filmina ' + it.num, elegir(it, 'media', ['imagen', 'video'], 'Sin archivo', () => { it.clase = it.media && media[it.media] ? media[it.media].tipo : ''; })), h('label.chk', h('input', { type: 'checkbox', checked: !!it.base, onchange: e => { it.base = e.target.checked; cambio(); editor(); } }), h('span', 'Es una BASE (si falta su archivo, repite la anterior)')), campo('Cómo entra', sel1(it, 'trans', { '': 'Fundido suave', glitch: 'Glitch', corte: 'Corte seco' })), campo('Cuenta regresiva en la cabina, en segundos (0 = no)', num(it, 'crono', 0, 600, 5)), campo('Volumen, si es un video', h('input', { type: 'range', min: 0, max: 100, value: it.vol, oninput: e => { it.vol = +e.target.value; guardar(); emitir(); } })));
      if (it.tipo === 'video') q.push(campo('Video', elegir(it, 'media', ['video'], 'Elegí un video')), campo('Al terminar', sel1(it, 'fin', { logo: 'Mostrar el logo', seguir: 'Seguir solo con lo próximo', quieto: 'Quedar en el último cuadro', loop: 'Repetir' })), campo('Volumen de este video', h('input', { type: 'range', min: 0, max: 100, value: it.vol, oninput: e => { it.vol = +e.target.value; guardar(); emitir(); } })));
      if (it.tipo === 'imagen') q.push(campo('Imagen', elegir(it, 'media', ['imagen'], 'Elegí una imagen')), campo('Texto al pie (opcional)', texto(it, 'texto')));
      if (it.tipo === 'placa') q.push(campo('Título', texto(it, 'titulo')), campo('Debajo', texto(it, 'sub')), campo('Placa propia', elegir(it, 'fondo', ['imagen'], 'La de la app')));
      if (it.tipo === 'bloque') q.push(campo('Nombre del bloque', texto(it, 'titulo')), h('p.suave', 'No sale al aire. En el Macrodeck, HOME muestra los bloques para saltar.'));
      if (it.tipo === 'noticia') q.push(campo('Titular', texto(it, 'titulo')), campo('Foto', elegir(it, 'media', ['imagen'], 'Sin foto')));
      if (it.tipo === 'elenco') q.push(campo('Arriba dice', texto(it, 'titulo', 'Con')), campo('Nombres, uno por línea', lineas(it.nombres.join('\n'), l => { it.nombres = l; }, 'Ana\nBeto')), campo('Segundos por nombre', num(it, 'seg', .6, 10, .1)), campo('Placa propia (ya trae los nombres)', elegir(it, 'fondo', ['imagen'], 'La de la app')));
      if (it.tipo === 'premio') {
        const nn = it.cands.length ? it.cands.map(c => c.n) : [...new Set(show.items.flatMap(x => x.nombres || []))];
        const gan = h('div', h('input', { type: 'text', list: 'nn', maxlength: 60, value: it.ganador || '', placeholder: 'Escribí o elegí un nombre', oninput: e => { it.ganador = e.target.value; cambio(); } }), h('datalist', { id: 'nn' }, nn.map(n => h('option', { value: n }))));
        q.push(campo('Premio', texto(it, 'titulo')), campo('Nominados, uno por línea (opcional)', h('textarea', { rows: 4, value: it.cands.map(c => c.n).join('\n'), oninput: e => { it.cands = e.target.value.split('\n').map(x => x.trim()).filter(Boolean).map(n => ({ n })); cambio(); }, onchange: () => editor() })),
          h('label.chk', h('input', { type: 'checkbox', checked: !!it.voto, onchange: e => { it.voto = e.target.checked; cambio(); editor(); } }), h('span', 'Se vota en vivo (2 a 7 nominados)')), !it.voto && campo('Ganador', gan), campo('Foto del ganador (opcional)', elegir(it, 'foto', ['imagen'], 'Sin foto')), h('label.chk', h('input', { type: 'checkbox', checked: !!it.redoble, onchange: e => { it.redoble = e.target.checked; cambio(); editor(); } }), h('span', 'Pantalla "Y el premio es para…" antes del ganador')), it.redoble && campo('Segundos de redoble (0 = espera GO)', num(it, 'seg', 0, 30, .5)),
          ...Object.entries({ premio: 'Placa del premio', nominados: 'Placa de nominados', voto: 'Placa de votación (vacía)', ganador: 'Placa del ganador (sin nombre)' }).filter(([k]) => k === 'premio' || k === 'ganador' || (it.cands.length > 1 && (k === 'nominados' || it.voto))).map(([k, t]) => campo(t, elegir(it.placas, k, ['imagen'], 'La de la app'))));
      }
      if (it.tipo !== 'bloque') q.push(campo(it.tipo === 'premio' ? 'Música del ganador' : 'Música', elegir(it, 'musica', ['audio'], 'Sin música')), campo('Sonido de la tecla Comodín acá', elegir(it, 'comodin', ['audio'], 'El de siempre')), campo('Nota para la cabina', h('textarea', { rows: 2, value: it.nota || '', placeholder: 'Ej.: esperar a que salude', oninput: e => { it.nota = e.target.value; cambio(); } })));
      q.push(h('div.fila', h('button', { disabled: !i, onclick: () => mover(i, i - 1) }, 'Subir'), h('button', { disabled: i === show.items.length - 1, onclick: () => mover(i, i + 1) }, 'Bajar'), h('button', { onclick: () => insertar([Object.assign(JSON.parse(JSON.stringify(it)), { id: NY.id() })]) }, 'Duplicar'), h('button.peligro', { onclick: () => preguntar(`¿Borrar "${nom(it)}"?`, 'Borrar', () => { const id = motor.item && motor.item.id; show.items.splice(show.items.indexOf(it), 1); reubicar(id); sel = null; cambio(); editor(); }) }, 'Borrar')));
    } else if (k) {
      const c = () => { teclado(); mesa.mapa(show.teclas); }; let mt; const luego = () => { teclado(); clearTimeout(mt); mt = setTimeout(() => mesa.mapa(show.teclas), 1500); };
      q.push(h('h2', 'Tecla ' + 'ABCDE'[selTecla % 5] + (selTecla < 5 ? 1 : 2)), campo('Nombre', h('input', { type: 'text', maxlength: 18, value: k.nombre, oninput: e => { k.nombre = e.target.value; luego(); guardar(); } })), campo('Qué hace', sel1(k, 'accion', NY.ACCIONES, () => { if (k.accion === 'musical') Object.assign(k, NY.musical(k)); audio.apagarTecla(selTecla, .1); c(); editor(); })));
      if (k.accion === 'comodin') q.push(campo('Sonido', elegir(k, 'sonido', ['audio'], 'Sin sonido')));
      if (k.accion === 'callar') q.push(campo('Fade out de todo lo que suena, en segundos', segs(k, 'salida', 1.5)));
      if (k.accion === 'musical') {
        if (!k.modo || k.cierre == null) Object.assign(k, NY.musical(k)); const nt = selTecla, m = k.modo, varios = ['azar', 'secuencia', 'intro_loop'].includes(m), esLoop = m === 'loop' || m === 'intro_loop';
        const uno = n => { const p = { s: k.sonidos[n] || '' }; return elegir(p, 's', ['audio'], n < k.sonidos.length ? 'Sacar' : varios && k.sonidos.length ? 'Agregar otro…' : 'Elegí un sonido', () => { if (p.s) k.sonidos[n] = p.s; else k.sonidos.splice(n, 1); mesa.mapa(show.teclas); }); };
        q.push(campo('Cómo suena', sel1(k, 'modo', NY.MODOS, () => { audio.apagarTecla(nt, .1); c(); editor(); })));
        if (varios) { for (let n = 0; n <= k.sonidos.length; n++) q.push(campo(n === k.sonidos.length ? 'Sumar un sonido' : m === 'intro_loop' ? (n === k.sonidos.length - 1 ? 'Loop (el último se repite)' : 'Intro ' + (n + 1)) : 'Sonido ' + (n + 1), uno(n))); } else q.push(campo('Sonido', uno(0)));
        q.push(campo('Volumen de esta tecla (al medio, igual que los videos)', h('input', { type: 'range', min: 0, max: 150, value: k.vol, oninput: e => { k.vol = +e.target.value; audio.volTecla(nt, k.vol); guardar(); } })));
        const esMus = m === 'musica', sale = esLoop || esMus || m === 'mantener' ? 'salida' : 'cierre', cuenta = h('p.suave', { id: 'cuenta-fade' }), calc = () => contarFade(k, sale, cuenta);
        q.push(h('div.dos', campo('Fade in, en segundos', segs(k, 'entrada', 0, calc)), campo('Fade out, en segundos', segs(k, sale, 0, calc))), cuenta); calc();
        if (esMus) q.push(campo('Si vuelve después de otra', sel1(k, 'retoma', { no: 'Arranca de cero', si: 'Sigue desde donde quedó' }, marcar)), campo('Cuando termina', sel1(k, 'repite', { no: 'Se apaga', si: 'Vuelve a empezar' })));
        if (sale === 'cierre') q.push(campo('Si la tocás mientras suena', sel1(k, 'retoque', NY.RETOQUES)));
        if (esLoop) q.push(campo('Al prenderlo, apagar otros loops', sel1(k, 'grupo', NY.GRUPOS)));
        if (m === 'mantener') q.push(campo('Al soltar', elegir(k, 'alSoltar', ['audio'], 'Nada')));
        q.push(h('button.primario', { onpointerdown: e => { e.currentTarget.setPointerCapture(e.pointerId); tecla(nt, true); }, onpointerup: () => tecla(nt, false), onpointercancel: () => tecla(nt, false) }, m === 'mantener' ? 'Probar (mantené apretado)' : 'Probar'));
      }
      const res = h('div.iconos'), busca = t => { t = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); res.replaceChildren(...Object.values(NY.iconos).filter(x => (x[1] + ' ' + x[0] + ' ' + x[3]).toLowerCase().includes(t)).slice(0, 40).map(x => h('button', { title: x[1], 'aria-label': x[1], onclick: () => { k.icono = x[0]; c(); guardar(); } }, NY.icono(x[0])))); };
      q.push(campo('Ícono', h('input', { type: 'text', placeholder: 'Buscar: tambor, corona, fuego…', oninput: e => busca(e.target.value) })), res, h('p.suave', 'La pantalla de papel del Macrodeck tarda unos 15 segundos en redibujar: dejá las teclas listas antes del show.')); busca(k.icono || '');
    } else q.push(h('h2', 'Editar el show'), h('p.suave', 'Elegí un momento de la lista o una tecla para cambiarla. También podés arrastrar videos, fotos y sonidos a esta ventana.'));
    q.push(h('hr'), h('h3', 'Filminas numeradas'), h('p.suave', 'Elegí todos los archivos juntos: 1.png, 2.mp4… El número dice en qué lugar van. Si ya había uno con ese número, lo reemplaza.'), h('div.fila', h('button.primario', { onclick: async () => filminas(await pedirArchivos('video/*,image/*', true)) }, 'Cargar filminas')), h('h3', 'Sonidos de las teclas'), h('p.suave', 'Elegí juntos los archivos A2, B2, C2, D2 y E2 (mp3, m4a o wav): cada uno va a su tecla, ya nivelado con los videos.'), h('div.fila', h('button.primario', { onclick: async () => sonidos(await pedirArchivos('audio/*', true)) }, 'Cargar sonidos')), h('hr'), h('h3', 'Agregar'), h('div.fila', h('button.primario', { onclick: async () => insertar(aItems(await sumar(await pedirArchivos('video/*,image/*,audio/*', true)))) }, 'Videos y fotos'), Object.entries(NY.TIPOS).filter(([t]) => !['video', 'imagen', 'filmina'].includes(t)).map(([t, n]) => h('button', { onclick: () => insertar([NY.itemNuevo(t)]) }, n))),
      det('Archivos', () => { const ms = Object.values(media); return ms.length ? ms.map(m => h('div.arch', h('span', m.nombre), h('small', m.tipo + (m.dur ? ' · ' + mmss(m.dur) : '') + ' · ' + (m.tam / 1048576).toFixed(1) + ' MB'), h('button', { onclick: () => preguntar(`¿Sacar "${m.nombre}" de la app? El original no se toca.`, 'Sacar', async () => { await db.borrar(m.id); delete media[m.id]; delete minis[m.id]; audio.olvidar(m.id); cambio(); editor(); }) }, 'Sacar'))) : h('p.suave', 'Sin archivos propios todavía.'); }),
      det('Show', () => [campo('Nombre del show', texto(show, 'nombre', '', 60)), campo('Filmina base (vuelve después de cada premio)', elegir(show, 'logo', ['imagen'], 'La de la app')), h('div.fila', h('button.primario', { onclick: exportar }, 'Guardar en una carpeta'), h('button', { onclick: () => cargar(true) }, 'Cargar carpeta'), h('button', { onclick: () => cargar(false) }, 'Cargar show.json')), h('p.suave', 'La carpeta lleva el show, los archivos y la app: sirve de respaldo en un pendrive.'), h('div.fila', h('button', { onclick: () => preguntar('¿Cambiar el show actual por el de prueba? Tus archivos quedan.', 'Cargar', prueba) }, 'Show de prueba'), h('button', { onclick: () => preguntar('¿Volver las 10 teclas a como venían?', 'Volver', () => { show.teclas = NY.teclasFabrica(); const real = Object.values(media).find(m => m.tipo === 'audio' && /^aplausos 1/i.test(m.nombre)); if (real) show.teclas[9].sonidos = [real.id]; teclado(); mesa.mapa(show.teclas); cambio(); editor(); }) }, 'Teclas de fábrica'))]),
      h('p.ver', 'New Year ' + version));
    p.replaceChildren(...q.flat().filter(Boolean));
  }
  const abiertos = {}; const det = (t, f) => { const d = h('details', h('summary', t)); const ll = () => { d.append(...[f()].flat(3)); }; if (abiertos[t]) { d.open = true; ll(); } d.ontoggle = () => { abiertos[t] = d.open; if (d.open && d.children.length === 1) ll(); }; return d; };
  const sel1 = (o, k, ops, f) => { const s = h('select', { onchange: e => { o[k] = e.target.value; cambio(); if (f) f(); } }, Object.entries(ops).map(([v, t]) => h('option', { value: v }, t))); s.value = o[k] || Object.keys(ops)[0]; return s; };
  const num = (o, k, a, b, st) => h('input', { type: 'number', min: a, max: b, step: st, value: o[k], onchange: e => { o[k] = Math.max(a, Math.min(b, +e.target.value || 0)); e.target.value = o[k]; cambio(); } });
  // Segundos de un fade: se guarda mientras se escribe, asi Probar ya usa el numero nuevo
  const segs = (o, k, def, f) => h('input', { type: 'number', min: 0, max: 30, step: .5, value: o[k] == null ? def : o[k], oninput: e => { o[k] = Math.max(0, Math.min(30, +e.target.value || 0)); guardar(); if (f) f(); }, onchange: e => { e.target.value = o[k] == null ? def : o[k]; } });
  const enSeg = x => String(Math.round(x * 10) / 10).replace('.', ',') + ' s';
  async function contarFade(k, sale, p) {
    const a = k.entrada, b = k[sale], id = k.sonidos[0], sube = a ? 'Sube en ' + enSeg(a) : 'Entra de golpe';
    if (k.modo === 'mantener') return p.textContent = sube + ' al apretar y ' + (b ? 'baja en ' + enSeg(b) : 'se corta') + ' al soltar.';
    if (k.modo === 'musica') return p.textContent = sube + ' y ' + (b ? 'baja en ' + enSeg(b) : 'se corta') + '. Si tocás otra música, primero baja esta entera y después entra la otra.';
    if (sale === 'salida') return p.textContent = sube + ' al prenderlo y ' + (b ? 'baja en ' + enSeg(b) : 'se corta') + ' al apagarlo.';
    if (k.modo !== 'una_vez') return p.textContent = 'En cada sonido: ' + sube.toLowerCase() + ' y ' + (b ? 'baja en los últimos ' + enSeg(b) : 'termina sin fade') + '.';
    if (!id) return p.textContent = ''; let d; try { d = await audio.duracion(id, media[id]); } catch (e) { return p.textContent = ''; }
    if (a !== k.entrada || b !== k[sale]) return;                        // ya se escribio otro numero
    p.textContent = 'Dura ' + enSeg(d) + '. ' + (a + b > d ? 'Los dos fades no entran: la app los acorta parejo.' : sube + ', suena entero ' + enSeg(d - a - b) + (b ? ' y baja en los últimos ' + enSeg(b) : ' y termina sin fade') + '.');
  }
  const version = document.querySelector('meta[name="app-version"]').content;
  async function exportar() { if (!window.showDirectoryPicker) return avisar('Para guardar en carpeta hace falta Chrome', 1); try { const n = await NY.exportar(show, media, avisar); avisar('Listo: show guardado con ' + n + ' archivos'); } catch (e) { if (e.name !== 'AbortError') avisar('No se pudo guardar: ' + e.message, 1); } }
  const resumen = f => (f.cargadas.length > 1 ? f.cargadas.length + ' filminas cargadas' : 'Filmina ' + f.cargadas[0] + ' cargada') + (f.faltan.length ? '. No están: ' + f.faltan.join(', ') : '. Están todas');
  async function sonidos(files) {
    if (!files.length) return; const r = await NY.sonidosTecla(files, show, avisar);
    if (!r.cargados.length) return avisar(r.errores.length ? r.errores.join(' · ') : 'Ningún archivo se llama A2, B2, C2, D2 o E2', 1);
    media = {}; minis = {}; for (const m of await db.todas()) { const { blob, ...x } = m; media[m.id] = x; if (m.mini) minis[m.id] = m.mini; }
    precargar(); teclado(); mesa.mapa(show.teclas); cambio(); editor(); avisar('Sonidos cargados y nivelados: ' + r.cargados.join(', ') + (r.errores.length ? '. Ojo: ' + r.errores.join(' · ') : ''), r.errores.length);
  }
  async function filminas(files) {
    if (!files.length) return; const id = motor.item && motor.item.id, r = await NY.filminas(files, show, avisar);
    if (!r.cargadas.length) return avisar(r.errores.length ? r.errores.join(' · ') : 'Ningún archivo empieza con un número, como 1.png o 2.mp4', 1);
    await NY.limpiarFilminas(show); media = {}; minis = {}; for (const m of await db.todas()) { const { blob, ...x } = m; media[m.id] = x; if (m.mini) minis[m.id] = m.mini; }
    reubicar(id); otra++; cambio(); editor(); avisar(resumen(r) + (r.errores.length ? '. Ojo: ' + r.errores.join(' · ') : ''), r.errores.length);
  }
  async function cargar(carpeta) { const f = await pedirArchivos(carpeta ? '' : '.json', false, carpeta); if (f.length) await cargarShow(f); }
  async function cargarShow(files) { try { const r = await NY.importar(files, avisar); await poner(r.show); avisar(r.faltan.length ? 'Cargado, pero falta: ' + r.faltan.join(', ') : 'Show cargado' + (r.filminas && r.filminas.cargadas.length ? ': ' + resumen(r.filminas) : ''), r.faltan.length); } catch (e) { avisar('No se pudo cargar: ' + e.message, 1); } }
  async function poner(s) { media = {}; minis = {}; for (const m of await db.todas()) { const { blob, ...r } = m; media[m.id] = r; if (m.mini) minis[m.id] = m.mini; } show = s; motor = new NY.Motor(show); sel = null; selTecla = -1; audio.cortar(); audio.olvidarMusicas(); audio.ponerVol(show.vol); vols(); teclado(); mesa.mapa(show.teclas); await db.guardar('show', JSON.parse(JSON.stringify(show))); precargar(); pintar(); editor(); }
  // En la web, con el link de avance: al abrir, y cada vez que se vuelve a la pestana, trae lo nuevo. Si aca se toco algo, pregunta antes de pisarlo
  let bajando = false, visto = '';
  const leer = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, rotular = () => { const a = leer('ny_avance_v'); $('avance').textContent = a && NY.avance.clave ? 'Actualizado ' + a.split('|')[1] : ''; };
  async function avance(primera) {
    if (!NY.avance.clave || bajando) return; bajando = true;
    try {
      const ind = await NY.avance.indice(), v = ind.v + '|' + ind.cuando;
      const traer = async () => {
        bajando = true;
        try {
          const it = motor.item, num = it && (it.num != null ? it.num : it.nums && it.nums[0]), r = await NY.importar(await NY.avance.archivos(ind, avisar), avisar); await poner(r.show);
          try { localStorage.setItem('ny_avance_v', v); localStorage.setItem('ny_avance_show', JSON.stringify(show)); } catch (e) {}
          const i = num == null ? -1 : show.items.findIndex(x => x.num === num || (x.nums && x.nums[0] === num)); if (i >= 0) { motor.ir(i); otra++; pintar(); }
          rotular(); avisar('Show al día. ' + resumen(r.filminas) + (r.faltan.length ? '. Ojo: ' + r.faltan.join(' · ') : ''), 1);
        } catch (e) { avisar('No se pudo bajar el show: ' + e.message, 1); } finally { bajando = false; }
      };
      rotular(); if (leer('ny_avance_v') === v) return;
      if (primera || (!NY.enShow() && leer('ny_avance_show') === JSON.stringify(show))) return await traer();
      if (visto !== v) { visto = v; preguntar('Hay una versión nueva del show (' + ind.cuando + '). Si la cargás, se pierde lo que hayas cambiado en este navegador.', 'Cargar', traer); }
    } catch (e) { if (e.name === 'OperationError') localStorage.removeItem('ny_avance_clave'); avisar(e.name === 'OperationError' ? 'El link del show no es el correcto' : 'No pude ver si hay cambios del show: ' + e.message, 1); } finally { bajando = false; }
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && avance());
  async function prueba() { let v = Object.values(media).find(m => m.id === 'prueba'); if (!v) { const b = NY.dataBlob(NY.VIDEO_PRUEBA); v = await NY.meter(new File([b], 'Video de prueba.webm', { type: 'video/webm' }), 'prueba'); } await poner(NY.showPrueba('prueba')); avisar('Show de prueba listo: apretá GO'); }
  const precargar = () => audio.preparar(show.teclas.flatMap(k => k.modo === 'musica' && k.sonidos || []).filter(x => x[0] === '*' || media[x])) && audio.cargarTeclas(show.teclas.flatMap(k => k.modo !== 'musica' && k.sonidos || []).filter(x => x[0] === '*' || media[x])) && audio.cargar([...Object.keys(INT), ...show.teclas.flatMap(k => [k.sonido, k.alSoltar]), ...show.items.flatMap(i => [i.musica, i.comodin])].filter(x => x && (x[0] === '*' || media[x])));
  addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); const f = [...e.dataTransfer.files]; if (!editando) return avisar('Para agregar archivos, abrí "Editar"'); if (f.length === 1 && /\.json$/i.test(f[0].name)) return preguntar('¿Cambiar el show actual por este?', 'Cargar', () => cargarShow(f)); if (f.every(x => NY.numeroDe(x) >= 0)) return filminas(f); if (f.every(x => NY.teclaDe(x) >= 0)) return sonidos(f); insertar(aItems(await sumar(f))); });

  // ---------------- Chequeo previo: prueba las cosas de verdad, no pregunta
  async function chequeo() {
    const d = h('dialog.chequeo', h('h2', 'Chequeo antes del show')), ul = h('ul'), fila = (ok, t, x) => ul.append(h('li.' + (ok === true ? 'ok' : ok === null ? 'warn' : 'mal'), h('b', ok === true ? '✓' : '!'), h('span', t), x || ''));
    d.append(ul, h('div.fila', h('button', { onclick: () => { canal.postMessage(Object.assign(estado(), { e: { k: 'prueba', clave: 'prueba' }, tapa: null })); } }, 'Imagen de prueba'), h('button', { onclick: () => { audio.despertar(); sonar('*aplausos'); } }, 'Sonido de prueba'), h('button.primario', { onclick: () => d.close() }, 'Listo'))); d.onclose = () => { d.remove(); emitir(); }; document.body.append(d); d.showModal(); await audio.despertar().catch(() => {});
    fila(pant ? (pant.completa ? true : null) : false, !pant ? 'La ventana del proyector no está abierta' : !pant.completa ? 'La ventana del proyector no está en pantalla completa' : 'Proyector en pantalla completa');
    fila(screen.isExtended ? true : null, screen.isExtended ? 'Dos pantallas, en modo extendido' : 'Solo veo una pantalla: conectá el proyector y elegí "extender"');
    fila(mesa.conectado ? true : null, mesa.conectado ? 'Macrodeck conectado' : 'Macrodeck sin conectar (podés seguir con el teclado)');
    fila(audio.ctx.state === 'running', audio.ctx.state === 'running' ? 'Sonido activo. Tocá "Sonido de prueba" y fijate que salga por el parlante' : 'El sonido está frenado: hacé clic en la cabina');
    if (bat.n != null) fila(bat.c || (bat.n > 60 ? null : false), bat.c ? 'Compu enchufada' : 'Compu sin cargador, batería ' + bat.n + '%');
    const inc = show.items.filter(falta); fila(!inc.length && !!show.items.length, !show.items.length ? 'El show está vacío' : inc.length ? 'Sin completar: ' + inc.map(i => nom(i) + ' (' + falta(i).toLowerCase() + ')').join(', ') : show.items.filter(i => i.tipo !== 'bloque').length + ' momentos completos');
    const usa = new Set([show.logo, ...show.items.flatMap(i => [i.media, i.musica, i.comodin, i.foto, i.fondo, ...Object.values(i.placas || {})]), ...show.teclas.flatMap(k => [k.sonido, k.alSoltar, ...(k.sonidos || [])])].filter(x => x && x[0] !== '*')), rotos = [];
    for (const id of usa) { try { const m = await db.media(id); await NY.revisar(m.blob, m.tipo); } catch (e) { rotos.push(media[id] ? media[id].nombre : 'archivo perdido'); } }
    fila(!rotos.length, rotos.length ? 'No andan en esta compu: ' + rotos.join(', ') : usa.size ? (usa.size > 1 ? usa.size + ' archivos abiertos y probados' : 'Archivo abierto y probado') : 'Sin archivos propios, solo sonidos de fábrica');
    if (location.protocol !== 'file:') { const ok = await offline(); fila(ok, ok ? 'Anda sin internet' : 'Todavía no quedó guardada para andar sin internet: recargá la página con conexión'); }
  }
  async function offline() { try { const c = await caches.open('newyear-kit-v1'); for (const f of NY.APP) if (!await c.match(f)) await c.add(f); return !!(await navigator.serviceWorker.getRegistration()); } catch (e) { return false; } }

  // ---------------- Armado de la ventana
  const chip = (id, f) => h('button.chip', { id, onclick: f }, h('i'), h('span'));
  const rango = (k, t) => h('label.vol', h('span', t), h('input', { id: 'v-' + k, type: 'range', min: 0, max: 100, value: show.vol[k], oninput: e => { show.vol[k] = +e.target.value; if (k === 'maestro' && perV >= 0) anclaM = { v: perV, x: show.vol.maestro }; audio.ponerVol(show.vol); if (k === 'video' || k === 'maestro') { emitir(); enVivo(); } guardar(); espejo(); } }));
  const vols = () => ['maestro', 'efectos', 'musica', 'video'].forEach(k => { $('v-' + k).value = show.vol[k]; });
  async function elegirSalida() {
    let ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput');
    if (!ds.some(d => d.label)) { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput'); } catch (e) { return avisar('Sin ese permiso no puedo ver los parlantes: elegilo en el sonido de la compu', 1); } }
    const d = h('dialog', h('h2', '¿Por dónde sale el sonido?'), h('p.suave', 'Si el parlante figura dos veces, no elijas "manos libres": suena a teléfono.'), h('div.col', [{ deviceId: '', label: 'La que use la compu' }, ...ds.filter(x => !['default', 'communications'].includes(x.deviceId))].map(x => h('button' + (x.deviceId === salidaId ? '.primario' : ''), { onclick: async () => { try { await audio.salida(x.deviceId); salidaId = x.deviceId; localStorage.setItem('ny_salida', salidaId); emitir(); d.close(); sonar('*chan'); } catch (e) { avisar('Esa salida no responde', 1); } } }, x.label || 'Salida')))); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
  }
  document.body.replaceChildren(
    h('header', h('h1', 'New Year'), h('small.suave', { id: 'avance' }), chip('c-pant', () => pant ? completar() : abrirPantalla()), chip('c-mesa', () => { audio.despertar(); if (mesa.conectado) return preguntar('¿Desconectar el Macrodeck?', 'Desconectar', () => mesa.desconectar()); if (!MD.BleTransport.disponible()) return avisar('Este navegador no tiene Bluetooth: usá Chrome', 1); mesa.conectar().catch(() => {}); }), h('span.chip', { id: 'c-bat' }, h('i'), h('span')), h('div.crece'), h('button', { onclick: elegirSalida }, 'Parlante'), h('button', { onclick: chequeo }, 'Chequeo'), h('button', { id: 'b-edit', 'aria-pressed': 'false', onclick: () => { editando = !editando; document.body.classList.toggle('editando', editando); $('b-edit').textContent = editando ? 'Volver al show' : 'Editar'; $('b-edit').setAttribute('aria-pressed', editando); lista(); marcar(); editor(); } }, 'Editar'), h('div.reloj', h('b', { id: 'crono', title: 'Tiempo de show (clic para poner en cero)', onclick: () => preguntar('¿Volver al principio del show y poner el reloj en cero?', 'Volver', () => { audio.cortar(); audio.olvidarMusicas(); motor = new NY.Motor(show); otra++; alEntrar(); pintar(); }) }), h('small', { id: 'hora' }))),
    h('main', h('ol', { id: 'lista' }),
      h('section.medio', h('div.mons', h('figure', h('figcaption', h('b.rojo', 'Al aire'), h('span', { id: 'aire-n' }), h('em', { id: 'aire-t' })), h('div.mon', { id: 'aire' }), h('div.prog', h('i', { id: 'aire-p' }))), h('figure', h('figcaption', h('b', 'Sigue'), h('span', { id: 'sigue-n' })), h('div.mon', { id: 'sigue' }))),
        h('div.no', { id: 'mandos' }, h('button', { id: 'v-pausa', onclick: pausar }), h('button', { id: 'v-menos', title: '5 segundos para atrás', onclick: () => tiempo && saltar(tiempo.a - 5, true) }, '−5'),
          h('input', { id: 'v-ir', type: 'range', min: 0, max: 1, step: .05, value: 0, 'aria-label': 'Momento del video', onpointerdown: () => { llevando = true; }, oninput: e => saltar(+e.target.value), onchange: e => { llevando = false; saltar(+e.target.value, true); }, onpointerup: () => { llevando = false; }, onpointercancel: () => { llevando = false; } }),
          h('button', { id: 'v-mas', title: '5 segundos para adelante', onclick: () => tiempo && saltar(tiempo.a + 5, true) }, '+5'), h('b', { id: 'v-tiempo' })),
        h('p', { id: 'nota' }), h('div.gofila', h('button', { id: 'go', onclick: () => { audio.despertar(); hacer('go'); } }, 'GO'), h('div', { id: 'debate', hidden: true }, h('small', 'Debate'), h('b'))),
        h('div', { id: 'teclas' }), h('div', { id: 'voto', hidden: true }), h('div.vols', rango('maestro', 'General (la perilla)'), rango('efectos', 'Aplausos y efectos'), rango('musica', 'Música'), rango('video', 'Videos'), h('div.vu', h('i', { id: 'vu' })))),
      h('aside', { id: 'editor' })), h('div', { id: 'aviso', role: 'status' }));
  audio.onTecla = () => { marcar(); espejo(); }; audio.onError = x => { avisar(x.message === 'vacia' ? 'Esa tecla no tiene sonido: elegilo en Editar' : 'Ese sonido no carga', 1); marcar(); };
  teclado(); pintar();
  if (navigator.locks) navigator.locks.request('ny-cabina', { ifAvailable: true }, l => l ? new Promise(() => {}) : avisar('New Year ya está abierta en otra ventana: cerrá una, se pisan', 1)).catch(() => {});
  addEventListener('pointerdown', () => { audio.despertar(); if (salidaId) audio.salida(salidaId).catch(() => {}); precargar(); }, { once: true });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if (location.protocol !== 'file:' && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').then(offline).catch(() => {});
  NY.enShow = () => !!pant || editando || mesa.conectado || audio.sonando > 0;   // con el show armado no se actualiza sola: seria un papelon
  if (!guardado && !NY.avance.clave) await prueba().catch(() => avisar('No se pudo cargar el show de prueba', 1));
  avance(!guardado || (show.nombre === 'Show de prueba' && !leer('ny_avance_v')));
  NY.dep = { get motor() { return motor; }, get show() { return show; }, mesa, hacer, tecla };
};
