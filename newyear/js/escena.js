// escena.js - Dibuja un momento del show. Lo usan el proyector (grande) y las dos vistas previas de la cabina (chicas).
// Las placas son un fondo de 1920x1080 (fondos/*.jpg) con el texto encima: todo se ubica en pixeles de ese lienzo y se pasa a % del cuadro.
window.NY = window.NY || {};
(function (NY) {
  const { h } = NY;
  const img = (id, cls) => { const i = h('img.' + cls, { alt: '' }); if (id) i.lista = NY.db.url(id).then(u => { i.src = u; return i.decode(); }).catch(() => i.remove()); return i; };
  // Las frases y dibujos de cada show no van aca: la app se publica en una web abierta. Llegan con el show, como filminas

  // ---- Fondos: se cargan al abrir y quedan en memoria, asi ninguna placa entra a medio dibujar
  const FONDOS = ['portada', 'premio', 'panel', 'redoble', 'ganador'], guardadas = [];
  NY.fondosListos = Promise.all(FONDOS.map(n => { const i = new Image(); i.src = 'fondos/' + n + '.jpg'; guardadas.push(i); return i.decode().then(() => true, () => false); }));
  const fondo = n => h('img.fondo', { src: 'fondos/' + n + '.jpg', alt: '' });

  // ---- Texto que se achica solo hasta entrar en su caja, en 1 o mas renglones parejos
  const lapiz = document.createElement('canvas').getContext('2d'), LETRA = { lime: '400 100px Limelight', jose: '700 100px Josefin' };
  const ancho = (t, l) => { lapiz.font = LETRA[l]; return lapiz.measureText(t).width / 100; };
  function partir(pal, sep, n, l) {      // reparte las palabras en n renglones con el mas largo lo mas corto posible
    const m = pal.length, W = (a, b) => ancho(pal.slice(a, b).join(sep), l), mejor = [[0, []]];
    for (let j = 1; j <= m; j++) mejor[j] = [W(0, j), [0]];
    for (let k = 2; k <= n; k++) { const nu = []; for (let j = k; j <= m; j++) for (let i = k - 1; i < j; i++) { const v = Math.max(mejor[i][0], W(i, j)); if (!nu[j] || v < nu[j][0]) nu[j] = [v, [...mejor[i][1], i]]; } for (let j = 0; j <= m; j++) mejor[j] = nu[j] || mejor[j]; }
    const [w, c] = mejor[m]; return { w, r: c.map((a, i) => pal.slice(a, c[i + 1]).join(sep)) };
  }
  function ajustar(el) {
    const { pal, sep, w, a, max, l, ren } = el.ny; let mejor = null;
    if (pal.length) for (let n = 1; n <= Math.min(ren, pal.length); n++) { const p = partir(pal, sep, n, l), t = Math.min(max, w / p.w, a / n / 1.12); if (!mejor || t > mejor.t * 1.08) mejor = { t, r: p.r }; }
    el.replaceChildren(...(mejor ? mejor.r.map(x => h('div', x)) : [])); if (mejor) el.style.fontSize = mejor.t / 19.2 + 'cqw';
  }
  const lugar = (x, y, w, a) => `left:${x / 19.2}%;top:${y / 10.8}%;width:${w / 19.2}%;height:${a / 10.8}%`;
  // caja centrada en 960: y = arriba, w = ancho, a = alto, max = tamano mayor (pixeles de 1920x1080)
  function T(t, cls, y, w, a, max, o = {}) {
    const el = h('div.tx.' + cls, { style: lugar(960 - w / 2, y, w, a) }); el.ny = { w, a, max, l: cls.split('.')[0], ren: o.ren || 1 }; NY.escribir(el, t); return el;
  }
  NY.escribir = (el, t, ren) => { const lista = Array.isArray(t); Object.assign(el.ny, { pal: lista ? t.filter(Boolean) : String(t || '').split(/\s+/).filter(Boolean), sep: lista ? ' · ' : ' ' }); if (ren) Object.assign(el.ny, ren); ajustar(el); };
  Promise.all(Object.values(LETRA).map(f => document.fonts.load(f, 'Añ'))).then(() => document.querySelectorAll('.tx').forEach(el => el.ny && ajustar(el)), () => {});
  const dibujo = (e, cx, cy, r) => e.foto ? Object.assign(img(e.foto, 'dib'), { style: lugar(cx - r, cy - r, 2 * r, 2 * r) }) : null;

  // o.mini = vista previa: sin video, sin animacion. o.minis = miniaturas por id
  NY.dibujar = function (e, o = {}) {
    const p = h('div.pan.k-' + e.k), lienzo = h('div.lienzo');
    if (o.mini) p.classList.add('mini');
    const add = (...x) => p.append(...x.filter(Boolean)), placa = (n, ...x) => { p.classList.add('placa'); lienzo.append(fondo(n), ...x.filter(Boolean)); p.append(lienzo); };
    // Placa hecha afuera (imagen de 1920x1080): se muestra tal cual y la app solo escribe lo que cambia en vivo
    const suya = (...x) => { p.classList.add('placa'); lienzo.append(img(e.fondo, 'fondo'), ...x.filter(Boolean)); p.append(lienzo); };
    const rotulo = t => est.titulo && tinta(T(t, 'lime', est.titulo.y || 150, 1100, 120, 100, { ren: 2 }), est.titulo.color);
    const tinta = (el, c) => { if (c) el.style.color = c; return el; }, est = e.estilo || {};
    const barras = () => tinta(h('div.barras' + (e.cands.length > 5 ? '.muchas' : ''), { style: lugar(230, (est.voto || {}).y || 410, 1460, 540) }, e.cands.map((c, i) => h('div.barra', h('b', NY.LETRAS[i]), h('span.n', c.n), h('div.riel', h('div.lleva')), h('em', '0')))), (est.voto || {}).color);
    switch (e.k) {
      case 'negro': break;
      case 'video':
        if (o.mini) add(o.minis && o.minis[e.media] ? h('img.lleno', { src: o.minis[e.media], alt: '' }) : h('div.falta', e.media ? 'Video' : 'Falta elegir el video'));
        else { const v = h('video.lleno', { playsInline: true, preload: 'auto' }); v.loop = e.fin === 'loop'; add(v); p.video = v; }
        break;
      case 'imagen': add(e.media ? img(e.media, 'lleno') : h('div.falta', 'Falta elegir la imagen'), e.texto && h('div.epigrafe', e.texto)); break;
      case 'placa': if (e.fondo) { suya(); break; } placa('portada', T(e.titulo, 'lime.oro', 445, 1160, 170, 150, { ren: 2 }), T(e.sub, 'lime', 795, 1260, 150, 96, { ren: 2 })); break;
      case 'noticia': placa('panel', T('Último momento', 'lime', 143, 640, 84, 84), h('div.foto', { style: lugar(230, 370, 600, 560) }, e.media ? img(e.media, 'lleno') : h('span', '★')), Object.assign(T(e.titulo, 'jose', 370, 800, 560, 92, { ren: 6 }), { style: lugar(890, 370, 800, 560) })); p.querySelectorAll('.tx').forEach(ajustar); break;
      case 'elenco': if (e.fondo) { suya(); break; } placa('panel', T(e.titulo, 'lime', 143, 640, 84, 84), o.mini ? T(e.nombres || [], 'lime.nom', 400, 1500, 480, 100, { ren: 5 }) : T('', 'lime.nom', 400, 1500, 480, 250)); break;
      case 'premio': if (e.fondo) { suya(); break; } placa('premio', dibujo(e, 960, 260, 109), T(e.titulo, 'lime', 577, 940, 156, 132, { ren: 2 })); break;
      case 'nominados': if (e.fondo) { suya(); break; } placa('panel', T(e.titulo, 'lime', 135, 640, 100, 84, { ren: 2 }), T('Nominados', 'jose', 332, 1200, 58, 48), T(e.nombres || [], 'lime.entra', 430, 1500, 480, 130, { ren: 4 })); break;
      case 'voto':
        if (e.fondo) { suya(rotulo(e.titulo), e.ronda > 1 && T('¡Empate! Se vota de nuevo', 'jose.empate', 352, 1000, 54, 44), barras()); NY.votos(p, e); break; }
        placa('panel', T(e.titulo, 'lime', 135, 640, 100, 84, { ren: 2 }), T(e.ronda > 1 ? '¡Empate! Se vota de nuevo' : 'Votación en vivo', 'jose', 332, 1200, 58, 48),
          barras());
        NY.votos(p, e); break;
      case 'redoble': placa('redoble', h('div.penumbra'), T(e.titulo, 'jose.oro', 452, 1180, 54, 46), T('Y el premio es para…', 'lime.oro.late', 512, 1180, 118, 108)); break;
      case 'ganador': if (e.fondo) { const g = est.ganador || {}; suya(rotulo(e.titulo), tinta(T(e.ganador || '…', 'lime.gana', g.y == null ? 440 : g.y, g.w || 1200, g.a || 200, 190), g.color || '#111')); break; } placa('ganador', dibujo(e, 960, 217, 84), T(e.ganador || '…', 'lime.oro.gana', 507, 1120, 186, 190), T(e.titulo, 'lime', 843, 1300, 76, 66)); break;
      case 'prueba': add(h('div.prueba', h('div.centro', h('div.tit', 'New Year'), h('div.sub', 'Si ves los cuatro bordes dorados completos, el proyector está bien')))); break;
      default: {
        if (e.logo) { add(img(e.logo, 'logo')); break; }
        const m = /^(.*\S)\s+(\d{4})$/.exec(e.nombre || '') || [0, e.nombre, ''];      // "Mi show 2026": el ano va abajo
        placa('portada', T(m[1], 'lime.oro', 445, 1160, 170, 150, { ren: 2 }), T(m[2], 'lime', 795, 1260, 150, 110));
      }
    }
    return p;
  };
  // Confeti de los ganadores: 9 segundos encima de lo que haya (imagen, video o placa). Un solo lienzo de W x W*9/16 y 170 papeles, para compus modestas. sigue() = false lo corta
  NY.confeti = function (W, sigue) {
    const c = h('canvas.confeti'), H = c.height = W * 9 / 16, x = c.getContext('2d'), k = W / 1280; c.width = W;
    const col = ['#d4af37', '#e8c773', '#151512', '#8c6a1a'], ps = Array.from({ length: 170 }, () => ({ x: Math.random() * W, y: -Math.random() * H, v: (2.5 + Math.random() * 4) * k, a: Math.random() * 6, r: .04 + Math.random() * .1, w: (6 + Math.random() * 9) * k, c: col[Math.random() * 4 | 0] }));
    const t0 = performance.now(); let ant = t0;
    requestAnimationFrame(function paso(t) {
      if (t - t0 > 9000 || !sigue(c)) return c.remove();
      const d = Math.max(0, Math.min(3, (t - ant) / 16.7)); ant = t; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.globalAlpha = Math.min(1, (9000 - (t - t0)) / 1500);
      for (const q of ps) { q.y += q.v * d; q.a += q.r * d; q.x += Math.sin(q.a) * 1.2 * k * d; if (q.y > H + 20 * k && t - t0 < 5500) q.y = -20 * k; const g = q.a * .5, s = Math.cos(q.a), a = Math.cos(g), b = Math.sin(g); x.fillStyle = q.c; x.setTransform(a, b, -b * s, a * s, q.x, q.y); x.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); }
      requestAnimationFrame(paso);
    });
    return c;
  };
  NY.votos = function (p, e) {
    const max = Math.max(5, ...e.cands.map(c => c.v)), top = Math.max(1, ...e.cands.map(c => c.v));
    p.querySelectorAll('.barra').forEach((b, i) => { const c = e.cands[i]; if (!c) return; b.querySelector('.lleva').style.transform = 'scaleX(' + c.v / max + ')'; b.querySelector('em').textContent = c.v; b.classList.toggle('va', c.v === top); });
  };
})(window.NY);
