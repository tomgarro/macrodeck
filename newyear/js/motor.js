// motor.js - La logica del show, sin pantalla ni sonido: en que momento estamos y que sigue. (Se prueba sola, ver herramientas/newyear_test.js)
window.NY = window.NY || {};
(function (NY) {
  class Motor {
    constructor(show, pos) { this.show = show; this.i = -1; this.fase = ''; this.votos = null; this.ganador = null; this.tapa = null; this.inicio = 0; this.aviso = ''; if (pos) this.restaurar(pos); }
    guardarPos() { const it = this.item; return { id: it && it.id, fase: this.fase, votos: this.votos, ganador: this.ganador, tapa: this.tapa, inicio: this.inicio }; }
    restaurar(p) { const i = this.show.items.findIndex(x => x.id === p.id); if (i < 0) return; Object.assign(this, { i, fase: p.fase, votos: p.votos, ganador: p.ganador, tapa: p.tapa || null, inicio: p.inicio || 0 }); if (!this.fases(this.item).includes(this.fase)) this.fase = this.fases(this.item)[0]; }
    get item() { return this.show.items[this.i] || null; }
    get fin() { return this.i >= this.show.items.length; }
    fases(it) { return !it ? [''] : it.tipo !== 'premio' ? ['unico'] : it.voto && it.cands.length > 1 ? ['nominados', 'voto', 'redoble', 'ganador'] : ['nominados', 'redoble', 'ganador']; }
    saltable(it) { return it.tipo === 'bloque'; }           // los separadores no van al aire: ordenan la lista y sirven de atajo
    prox(i, d) { let j = i + d; while (this.show.items[j] && this.saltable(this.show.items[j])) j += d; return j; }
    entrar(i, fase) {
      this.i = Math.max(-1, Math.min(this.show.items.length, i)); const it = this.item;
      this.fase = it ? fase || this.fases(it)[0] : '';
      if (it && it.tipo === 'premio' && this.fase === 'nominados') { this.votos = null; this.ganador = it.voto ? null : it.ganador || null; }
      if (this.fase === 'voto') this.abrirVoto(it.cands.map(c => c.n).slice(0, 5));
    }
    abrirVoto(nombres, ronda) { this.votos = { cands: nombres.map(n => ({ n, v: 0 })), orden: [], ronda: ronda || 1 }; this.ganador = null; }
    ir(i) { if (this.show.items[i] && this.saltable(this.show.items[i])) i = this.prox(i, 1); this.tapa = null; this.aviso = ''; this.entrar(i); }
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
        this.ganador = top[0].n;
      }
      this.tapa = null;
      if (it && k < fs.length - 1) this.fase = fs[k + 1]; else return this.entrar2(this.prox(this.i, 1));
      if (this.fase === 'voto') this.abrirVoto(it.cands.map(c => c.n).slice(0, 5));
      return true;
    }
    entrar2(i) { this.entrar(i); return true; }
    volver() {
      this.aviso = '';
      if (this.tapa) { this.tapa = null; return true; }
      if (this.fase === 'voto' && this.votos.orden.length) { this.votos.cands[this.votos.orden.pop()].v--; return true; }   // en votacion, Volver = deshacer el ultimo voto
      if (this.i < 0) return false;
      const fs = this.fases(this.item), k = fs.indexOf(this.fase);
      if (this.item && k > 0) { const f = this.fase === 'ganador' ? fs[k - 2] : fs[k - 1]; if (f === 'voto') { this.fase = f; this.ganador = null; } else this.entrar(this.i, f); return true; }   // del ganador se vuelve a antes del redoble, con los votos puestos
      this.entrar(this.prox(this.i, -1)); return true;
    }
    votar(k, d) { if (this.fase !== 'voto' || !this.votos.cands[k]) return false; const c = this.votos.cands[k]; if (d < 0) { const p = this.votos.orden.lastIndexOf(k); if (p < 0) return false; this.votos.orden.splice(p, 1); c.v--; } else { this.votos.orden.push(k); c.v++; } return true; }
    taparCon(t) { this.tapa = this.tapa === t ? null : t; }
    // Lo que tiene que mostrar el proyector (objeto simple, viaja entre ventanas)
    escena(it = this.item, fase = this.fase, vivo = true) {
      const s = this.show, clave = (it ? it.id : 'logo') + '|' + fase + (fase === 'voto' && vivo && this.votos ? this.votos.ronda : '');
      const e = { clave, k: 'logo', logo: s.logo, nombre: s.nombre };
      if (!it) return e;
      if (it.tipo === 'premio') {
        const vv = vivo && this.votos ? this.votos : { cands: it.cands.slice(0, 5).map(c => ({ n: c.n, v: 0 })), ronda: 1 };
        Object.assign(e, { k: fase, titulo: it.titulo, nombres: it.cands.map(c => c.n), foto: it.foto });
        if (fase === 'voto') Object.assign(e, { cands: vv.cands.map(c => ({ n: c.n, v: c.v })), ronda: vv.ronda });
        if (fase === 'ganador') e.ganador = (vivo ? this.ganador : it.voto ? '?' : it.ganador) || '';
        return e;
      }
      if (it.tipo === 'musica') return e;
      return Object.assign(e, { k: it.tipo, titulo: it.titulo, sub: it.sub, texto: it.texto, media: it.media, vol: it.vol, fin: it.fin, nombres: it.nombres, seg: it.seg });
    }
    // Lo que sigue: { it, fase }
    siguiente() { const it = this.item, fs = this.fases(it), k = fs.indexOf(this.fase); if (it && k < fs.length - 1) return { it, fase: fs[k + 1] }; const n = this.show.items[this.prox(this.i, 1)]; return n && !this.fin ? { it: n, fase: this.fases(n)[0] } : null; }
  }
  NY.Motor = Motor;
  NY.FASES = { nominados: 'Nominados', voto: 'Votación', redoble: 'Redoble', ganador: 'Ganador' };
})(window.NY);
