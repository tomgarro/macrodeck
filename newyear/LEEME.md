# New Year · cabina para shows en vivo

Español rioplatense. Cabina con estética Grafito; lo que sale al aire es art déco dorado sobre negro. Solo compu (Chrome en Mac o Windows): necesita dos ventanas y Web Bluetooth.

```mermaid
flowchart LR
  M[Macrodeck, programa D&D] <-- Bluetooth, mismas tramas que D&D --> C[Cabina]
  T[Teclado y mouse] --> C
  C -- BroadcastChannel --> P[Ventana del proyector]
  D[(IndexedDB: show y archivos)] --> C
  D --> P
  C -- efectos y musica --> S[Parlante]
  P -- sonido de los videos --> S
```

| Archivo | Qué hace |
|---|---|
| `js/motor.js` | la lógica (momentos, fases, votos), sin pantalla: se prueba con `herramientas/newyear_test.js` |
| `js/cabina.js` | la interfaz del técnico, teclas, edición y chequeo |
| `js/pantalla.js`, `js/escena.js` | el proyector y cómo se dibuja cada momento (también las vistas previas) |
| `js/audio.js` | efectos, redoble, música, tono que mantiene despierto al parlante Bluetooth |
| `js/mesa.js` | qué se le manda al Macrodeck |
| `js/archivos.js` | cargar archivos, guardar y cargar carpeta. `NY.APP` lista los archivos de la app: **igual que `SHELL` en `sw.js`** |
| `js/protocolo.js`, `transporte.js`, `iconos_datos.js` | copias de `app-dnd/js/`: si cambian allá, copiarlas |
| `js/sonidos_datos.js` | sonidos y video de prueba, hechos por código (`herramientas/newyear_sonidos.py`) |

Reglas:
- **Versión** en `index.html` (meta) y `app.json`, iguales. Se actualiza sola, salvo con el proyector abierto, el Macrodeck conectado o editando.
- **Nada del show real en el repo**: se publica en una web abierta. Los shows van en `show.json` aparte.
- El mapa de teclas de la e-Paper tarda unos 15 s en redibujar: no cambiarlo durante el show. En votación solo cambian OLED y LEDs.
- No tiene avisos push ni ícono para la tablet: no se usa ahí.
- Al actualizarse, el `sw.js` de D&D borra las cachés de las otras apps del mismo sitio. New Year repone la suya al abrir con internet y el chequeo lo confirma.

Teclado: Espacio o flecha derecha = GO, flecha izquierda = Volver, B = negro, L = logo, Esc = cortar todo, Q W E R T y A S D F G = las 10 teclas.
