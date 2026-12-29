// avance.js - En la web: trae el show real a medida que se arma. Los archivos estan en avance/, cifrados (AES-256):
// sin la clave del link (#ver=...) no se puede leer nada, ni los nombres de las filminas. La clave queda guardada en ese navegador.
window.NY = window.NY || {};
(function (NY) {
  const hex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16)), web = /^https?:$/.test(location.protocol);
  NY.avance = {
    get clave() { try { return web && localStorage.getItem('ny_avance_clave') || ''; } catch (e) { return ''; } },
    // Guarda la clave que viene en el link y la saca de la barra de direcciones
    leerLink() { const m = /^#ver=([0-9a-f]{64})$/i.exec(location.hash); if (!web || !m) return; try { localStorage.setItem('ny_avance_clave', m[1].toLowerCase()); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); },
    async abrir(nombre, opciones) {
      const r = await fetch('avance/' + nombre, opciones); if (!r.ok) throw new Error('no está ' + nombre);
      const b = await r.arrayBuffer(), k = await crypto.subtle.importKey('raw', hex(NY.avance.clave), 'AES-CBC', false, ['decrypt']);
      return crypto.subtle.decrypt({ name: 'AES-CBC', iv: b.slice(0, 16) }, k, b.slice(16));      // los primeros 16 bytes son el vector inicial
    },
    indice: async () => JSON.parse(new TextDecoder().decode(await NY.avance.abrir('indice.bin', { cache: 'no-cache' }))),
    // Baja todo de a 4 y lo devuelve como si se hubiera elegido la carpeta a mano. Los nombres cambian con el contenido: lo que no cambio sale de la cache
    async archivos(ind, decir) {
      const l = ind.archivos.slice(), out = []; let n = 0;
      await Promise.all([1, 2, 3, 4].map(async () => { for (let a; (a = l.shift());) { out.push(new File([await NY.avance.abrir(a.f, { cache: 'force-cache' })], a.n)); decir('Bajando el show: ' + ++n + ' de ' + ind.archivos.length + '…'); } }));
      return out;
    },
  };
})(window.NY);
