// mesa.js - El Macrodeck fisico. Usa el MISMO idioma que la app de D&D (protocolo.js), asi no hay que tocar el firmware: se entra al programa D&D (B1).
window.NY = window.NY || {};
(function (NY) {
  const P = MD.P, iconos = {}; (MD.IconosDatos ? MD.IconosDatos.items : []).forEach(x => { iconos[x[0]] = x; });
  const bits = id => { const x = iconos[id]; return x ? Uint8Array.from(x[4].match(/../g), b => parseInt(b, 16)) : null; };
  NY.iconos = iconos;
  NY.icono = (id, color) => { const c = NY.h('canvas.ico', { width: 24, height: 24 }), b = bits(id), x = c.getContext('2d'); if (b) { x.fillStyle = color || '#ebebeb'; for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) if (b[j * 3 + (i >> 3)] & (0x80 >> (i & 7))) x.fillRect(i, j, 1, 1); } return c; };
  const GLIFO = { mantener: 'mantener', cortar: 'silenciar', callar: 'silenciar' };
  NY.Mesa = class {
    constructor(on) {
      this.on = on; this.t = new MD.BleTransport(); this.ult = {}; this.bat = -1;
      this.t.onEstado = (e, d) => { if (e !== 'conectado') on.corte(); on.estado(e, d); };
      this.t.onConectado = () => { this.ult = {}; this.t.send(P.enc.hola()); this.mapa(this.teclas); this.t.send(P.enc.tracker(false)); on.lista(); };
      this.t.onFrame = f => { const m = P.dec(f); if (!m) return;
        if (m.t === 'tecla' && m.i < 10) on.tecla(m.i, m.abajo);
        else if (m.t === 'perilla') on.perilla(m.v);
        else if (m.t === 'volCelu') on.perilla(Math.round(m.v * 2.55));
        else if (m.t === 'escena') on.atajo(m.i);
        else if (m.t === 'reenviar') { this.ult = {}; this.mapa(this.teclas); on.lista(); }
        else if (m.t === 'macBat') { this.bat = m.pct; on.estado(this.t.estado); }
        else if (m.t === 'trkPresente' && m.p) on.tracker(); };
      setInterval(() => this.t.conectado && this.celu && this.t.send(this.celu), 5000);    // el equipo olvida estos datos a los 15 s
    }
    get conectado() { return this.t.conectado; }
    conectar() { return this.t.conectar(); }
    desconectar() { this.t.desconectar(); }
    mapa(teclas) { this.teclas = teclas; if (this.t.conectado && teclas) this.t.sendVarias(P.tramasMapa(teclas.map(k => k.accion === 'nada' ? null : { nombre: k.nombre, tipo: k.accion === 'musical' ? k.modo : GLIFO[k.accion] || 'una_vez', icono: bits(k.icono) }))); }
    // Solo se manda lo que cambio: el Bluetooth queda libre para que las teclas respondan al toque
    _si(k, v, f) { const s = JSON.stringify(v); if (!this.t.conectado || this.ult[k] === s) return; this.ult[k] = s; this.t.sendVarias(f()); }
    mostrar({ leds, oled, titulo, atajos, atajo, bat, cargando, vol }) {
      this._si('l', leds, () => [P.enc.leds(leds)]);
      oled.forEach((x, i) => this._si('o' + i, x, () => [P.enc.oled(i, x)]));
      this.celu = P.enc.celu(bat == null ? 255 : bat, (cargando ? 1 : 0) | 2 | 4 | 8, vol);
      this._si('z', [bat, cargando, vol], () => [this.celu]);
      this._si('y', titulo, () => P.tramasTitulo(titulo));
      if (atajos.length) this._si('s', [atajos, atajo], () => P.tramasEscenas(atajos, atajo));
    }
  };
})(window.NY);
