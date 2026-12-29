// motor.js - La logica del show, sin pantalla ni sonido: en que momento estamos y que sigue. (Se prueba sola, ver herramientas/newyear_test.js)
window.NY = window.NY || {};
(function (NY) {
  class Motor {
    constructor(show, pos) { this.show = show; this.i = -1; this.fase = ''; this.votos = null; this.ganador = null; this.tapa = null; this.inicio = 0; this.aviso = ''; if (pos) this.restaurar(pos); }
    guardarPos() { const it = this.item; return { id: it && it.id, fase: this.fase, votos: this.votos, ganador: this.ganador, tapa: this.tapa, inicio: this.inicio }; }
    restaurar(p) { const i = this.show.items.findIndex(x => x.id === p.id); if (i < 0) return; Object.assign(this, { i, fase: p.fase, votos: p.votos, ganador: p.ganador, tapa: p.tapa || null, inicio: p.inicio || 0 }); if (!this.fases(this.item).includes(this.fase)) this.fase = this.fases(this.item)[0]; }
    get item() { return this.show.items[this.i] || null; }
    get fin() { return this.i >= this.show.items.length; }
    fases(it) { return !it ? [''] : it.tipo !== 'premio' ? ['unico'] : it.directo ? ['voto', 'ganador'] : ['premio', it.cands.length > 1 && 'nominados', it.voto && it.cands.length > 1 && 'voto', it.redoble && 'redoble', 'ganador', 'base'].filter(Boolean); }   // cada premio termina en la filmina base
    // No van al aire: los separadores (ordenan la lista y sirven de atajo) y las filminas cuyo archivo no esta. Una base que falta no se saltea: repite la anterior
    vacia(it) { return it.tipo === 'bloque' || (it.tipo === 'filmina' && !it.media && !it.base); }
    // Dos bases seguidas (o la primera, que ya esta puesta antes de arrancar) serian un toque que no hace nada
    repetida(j) { const l = this.show.items, it = l[j]; if (it.tipo !== 'filmina' || !it.base || it.clase === 'video') return false; let k = j - 1; while (l[k] && this.vacia(l[k])) k--; return !l[k] || (l[k].tipo === 'filmina' && l[k].base); }
    prox(i, d) { let j = i + d; while (this.show.items[j] && (this.vacia(this.show.items[j]) || this.repetida(j))) j += d; return j; }
    baseDe(j) { const l = this.show.items; for (let k = j; k >= 0; k--) if (l[k] && l[k].tipo === 'filmina' && l[k].base && l[k].media) return l[k]; return null; }
    get logo() { const b = this.show.items.find(x => x.tipo === 'filmina' && x.base && x.media && x.clase === 'imagen'); return this.show.logo || (b ? b.media : ''); }
    entrar(i, fase) {
      this.i = Math.max(-1, Math.min(this.show.items.length, i)); const it = this.item;
      this.fase = it ? fase || this.fases(it)[0] : '';
      if (it && it.tipo === 'premio') {                    // al volver a un premio ya dado se recuerda que se voto
        const r = this.fase !== 'premio' && this.res && this.res[it.id] || {};
        this.votos = r.votos || null; this.ganador = it.voto ? r.ganador || null : it.ganador || null;
        if (this.fase === 'ganador' && it.voto && !this.ganador) this.fase = 'voto';
      }
      if (this.fase === 'voto') this.abrirVoto(it.cands.map(c => c.n).slice(0, NY.LETRAS.length));
    }
    abrirVoto(nombres, ronda) { this.votos = { cands: nombres.map(n => ({ n, v: 0 })), orden: [], ronda: ronda || 1 }; this.ganador = null; }
    ir(i) { if (this.show.items[i] && this.vacia(this.show.items[i])) i = this.prox(i, 1); this.tapa = null; this.aviso = ''; this.entrar(i); }
    // Devuelve true si paso algo
    go() {
      this.aviso = ''; if (this.fin) return false;
      if (!this.inicio) this.inicio = Date.now();
      const it = this.item, fs = this.fases(it), k = fs.indexOf(this.fase);
      if (it && this.fase === 'voto') {
        const max = Math.max(...this.votos.cands.map(c => c.v)), top = this.votos.cands.filter(c => c.v === max);
        if (!max) { this.aviso = 'Todavía no hay votos'; return false; }
        this.tapa = null;
        if (top.length > 1) { this.abrirVoto(top.map(c => c.n), this.votos.ronda + 1); this.aviso = 'Empate: se vota de nuevo'; return true; }
        this.ganador = top[0].n; (this.res = this.res || {})[it.id] = { ganador: this.ganador, votos: this.votos };
      }
      this.tapa = null;
      if (it && k < fs.length - 1) this.fase = fs[k + 1]; else return this.entrar2(this.prox(this.i, 1));
      if (this.fase === 'voto') this.abrirVoto(it.cands.map(c => c.n).slice(0, NY.LETRAS.length));
      return true;
    }
    entrar2(i) { this.entrar(i); return true; }
    volver() {
      this.aviso = '';
      if (this.tapa) { this.tapa = null; return true; }
      if (this.fase === 'voto' && this.votos.orden.length) { this.votos.cands[this.votos.orden.pop()].v--; return true; }   // en votacion, Volver = deshacer el ultimo voto
      if (this.i < 0) return false;
      const fs = this.fases(this.item), k = fs.indexOf(this.fase);
      if (this.item && k > 0) { const f = this.fase === 'ganador' && fs[k - 1] === 'redoble' ? fs[k - 2] : fs[k - 1]; if (f === 'voto' && this.votos) { this.fase = f; this.ganador = null; } else this.entrar(this.i, f); return true; }   // del ganador se vuelve a antes del redoble, con los votos puestos
      const j = this.prox(this.i, -1), p = this.show.items[j]; this.entrar(j, p ? this.fases(p).pop() : ''); return true;   // filmina por filmina, como un PowerPoint
    }
    votar(k, d) { if (this.fase !== 'voto' || !this.votos.cands[k]) return false; const c = this.votos.cands[k]; if (d < 0) { const p = this.votos.orden.lastIndexOf(k); if (p < 0) return false; this.votos.orden.splice(p, 1); c.v--; } else { this.votos.orden.push(k); c.v++; } return true; }
    taparCon(t) { this.tapa = this.tapa === t ? null : t; }
    // Lo que tiene que mostrar el proyector (objeto simple, viaja entre ventanas)
    escena(it = this.item, fase = this.fase, vivo = true) {
      const s = this.show, clave = (it ? it.id : 'logo') + '|' + fase + (fase === 'voto' && vivo && this.votos ? this.votos.ronda : '');
      const e = { clave, k: 'logo', logo: this.logo, nombre: s.nombre, estilo: s.estilo, trans: it && it.trans || '' };
      if (!it || fase === 'base') return e;
      if (it.tipo === 'premio') {
        const vv = vivo && this.votos ? this.votos : { cands: it.cands.slice(0, NY.LETRAS.length).map(c => ({ n: c.n, v: 0 })), ronda: 1 };
        Object.assign(e, { k: fase, titulo: it.titulo, nombres: it.cands.map(c => c.n), foto: it.foto, fondo: (it.placas || {})[fase] });
        if (fase === 'voto') Object.assign(e, { cands: vv.cands.map(c => ({ n: c.n, v: c.v })), ronda: vv.ronda });
        if (fase === 'ganador') e.gana = true, e.ganador = (vivo ? this.ganador : it.voto ? '?' : it.ganador) || '';
        return e;
      }
      if (it.tipo === 'filmina') {
        const f = it.media ? it : it.base ? this.baseDe(s.items.indexOf(it)) : null; if (it.rol === 'ganador') e.gana = true; if (!f) return e;
        return Object.assign(e, f.clase === 'video' ? { k: 'video', media: f.media, vol: it.vol, fin: it.base ? 'loop' : 'quieto' } : { k: 'imagen', media: f.media });
      }
      if (it.tipo === 'musica') return e;
      return Object.assign(e, { k: it.tipo, titulo: it.titulo, sub: it.sub, texto: it.texto, media: it.media, vol: it.vol, fin: it.fin, nombres: it.nombres, seg: it.seg, fondo: it.fondo });
    }
    // Lo que sigue: { it, fase }
    siguiente() { const it = this.item, fs = this.fases(it), k = fs.indexOf(this.fase); if (it && k < fs.length - 1) return { it, fase: fs[k + 1] }; const n = this.show.items[this.prox(this.i, 1)]; return n && !this.fin ? { it: n, fase: this.fases(n)[0] } : null; }
  }
  NY.Motor = Motor;
  NY.FASES = { premio: 'Premio', nominados: 'Nominados', voto: 'Votación', redoble: 'Redoble', ganador: 'Ganador', base: 'Base' };
})(window.NY);
