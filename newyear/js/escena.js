// escena.js - Dibuja un momento del show. Lo usan el proyector (grande) y las dos vistas previas de la cabina (chicas): todo se mide en % del cuadro.
window.NY = window.NY || {};
(function (NY) {
  const { h } = NY;
  const img = (id, cls) => { const i = h('img.' + cls, { alt: '' }); if (id) NY.db.url(id).then(u => { i.src = u; }, () => i.remove()); return i; };
  const deco = () => h('div.deco', h('i'), h('i'), h('i'), h('i'));
  const largo = (t, clase) => clase + (String(t || '').length > 26 ? '.xl' : String(t || '').length > 14 ? '.l' : '');
  const T = (t, clase) => h('div.' + largo(t, clase), String(t || ''));
  // o.mini = vista previa: sin video, sin animacion. o.minis = miniaturas por id
  NY.dibujar = function (e, o = {}) {
    const p = h('div.pan.k-' + e.k);
    if (o.mini) p.classList.add('mini');
    const add = (...x) => p.append(...x.filter(Boolean));
    switch (e.k) {
      case 'negro': break;
      case 'video':
        if (o.mini) add(o.minis && o.minis[e.media] ? h('img.lleno', { src: o.minis[e.media], alt: '' }) : h('div.falta', e.media ? 'Video' : 'Falta elegir el video'));
        else { const v = h('video.lleno', { playsInline: true, preload: 'auto' }); v.loop = e.fin === 'loop'; add(v); p.video = v; }
        break;
      case 'imagen': add(e.media ? img(e.media, 'lleno') : h('div.falta', 'Falta elegir la imagen'), e.texto && h('div.epigrafe', e.texto)); break;
      case 'placa': add(deco(), h('div.centro', T(e.titulo, 'tit'), h('div.raya'), e.sub && h('div.sub', e.sub))); break;
      case 'noticia': add(h('div.noti', h('div.noti-foto', e.media ? img(e.media, 'lleno') : h('span', '★')), h('div.noti-txt', h('b', 'ÚLTIMO MOMENTO'), T(e.titulo, 'noti-tit')))); break;
      case 'elenco': add(deco(), h('div.centro.elen', h('div.sub', e.titulo || ''), o.mini ? h('div.lista', (e.nombres || []).join(' · ')) : h('div.nom'))); break;
      case 'nominados': add(deco(), h('div.centro', h('div.sub', 'Premio'), T(e.titulo, 'tit'), h('div.raya'), h('div.nomis', e.nombres.map((n, i) => h('span', { style: '--i:' + i }, n))))); break;
      case 'voto':
        add(deco(), h('div.centro.voto', h('div.sub', e.ronda > 1 ? '¡Empate! Se vota de nuevo' : 'Votación en vivo'), T(e.titulo, 'tit2'),
          h('div.barras', e.cands.map((c, i) => h('div.barra', h('b', NY.LETRAS[i]), h('span.n', c.n), h('div.riel', h('div.lleva')), h('em', '0'))))));
        NY.votos(p, e); break;
      case 'redoble': add(deco(), h('div.focos', h('i'), h('i')), h('div.centro', h('div.sub', e.titulo), h('div.tit.l.late', 'Y el premio es para…'))); break;
      case 'ganador': add(deco(), h('div.centro.gana' + (e.foto ? '.confoto' : ''), e.foto && img(e.foto, 'foto'), h('div', h('div.sub', e.titulo), T(e.ganador || '…', 'tit'), h('div.raya')))); break;
      case 'prueba': add(h('div.prueba', h('div.centro', h('div.tit', 'New Year'), h('div.sub', 'Si ves los cuatro bordes dorados completos, el proyector está bien')))); break;
      default: add(e.logo ? img(e.logo, 'logo') : null, !e.logo && deco(), !e.logo && h('div.centro', T(e.nombre, 'tit'), h('div.raya'), h('div.sub', 'New Year')));
    }
    return p;
  };
  NY.votos = function (p, e) {
    const max = Math.max(5, ...e.cands.map(c => c.v)), top = Math.max(1, ...e.cands.map(c => c.v));
    p.querySelectorAll('.barra').forEach((b, i) => { const c = e.cands[i]; if (!c) return; b.querySelector('.lleva').style.width = 100 * c.v / max + '%'; b.querySelector('em').textContent = c.v; b.classList.toggle('va', c.v === top); });
  };
})(window.NY);
