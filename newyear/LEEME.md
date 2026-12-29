# New Year · cabina para shows en vivo

Español rioplatense. Cabina con estética Grafito; lo que sale al aire usa la estética de los certificados: marfil, negro y dorado, sobre los fondos de `fondos/`. Solo compu (Chrome en Mac o Windows): necesita dos ventanas y Web Bluetooth.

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
| `fondos/*.jpg` | 5 fondos vacíos de 1920x1080. El texto lo pone `escena.js`; el dibujo de un premio, si hay, es la `foto` del premio |
| `js/audio.js` | efectos, redoble, música, tono que mantiene despierto al parlante Bluetooth |
| `js/mesa.js` | qué se le manda al Macrodeck |
| `js/archivos.js` | cargar archivos, guardar y cargar carpeta. `NY.APP` lista los archivos de la app: **igual que `SHELL` en `sw.js`** |
| `js/avance.js`, `avance/*.bin` | el show real, cifrado, para verlo en la web mientras se arma. Lo sube un script de la PC de Tom; sin el link con la clave no se lee nada |
| `js/protocolo.js`, `transporte.js`, `iconos_datos.js` | copias de `app-dnd/js/`: si cambian allá, copiarlas |
| `js/sonidos_datos.js` | sonidos y video de prueba, hechos por código (`herramientas/newyear_sonidos.py`) |

Orden de un premio: premio, nominados (si hay), votación (si `voto`), redoble (si `redoble`), ganador y filmina base (`show.logo`). Volver retrocede filmina por filmina.

Filminas numeradas (`tipo: 'filmina'`): `num` es el lugar en el show y sale del nombre del archivo (`1.png`, `2.mp4`). Se muestran tal cual. La que falta se saltea; una `base` que falta repite la anterior; dos bases seguidas cuentan como una. Un número no previsto entra en su lugar. Los debates (`premio` con `directo` y `nums: [votación, ganador]`) los dibuja la app; si llega un archivo con uno de esos números, lo usa de fondo. `plan` son los segundos previstos y `show.total` el largo del show; la filmina con `cierre` es el colchón. `crono` pone una cuenta regresiva solo en la cabina (los nominados de cada debate, 90 s): sin sonido, y al terminar sigue en positivo.

Placas propias (1920x1080): `show.logo`, `item.placas.{premio,nominados,voto,ganador}` y `item.fondo` en placa y elenco. Encima la app solo escribe el ganador y las barras; `show.estilo.ganador` ({y,w,a,color}) y `show.estilo.voto` ({y,color}) ajustan ese texto. Con `show.estilo.titulo` ({y,color}) la app escribe también el nombre del premio, para usar una misma placa vacía en todos los debates.

Teclas de fábrica: A1 filmina pasada, B1 siguiente, C1 fundido a negro y vuelta, D1 VOT A, E1 VOT B, A2-D2 musicales, E2 apaga los sonidos con fundido, sin tocar pantalla, votación ni avance automático (también se puede pasar a musical). En la votación, D1 suma al primer nominado y E1 al segundo; Filmina pasada deshace el último voto. La votación admite hasta 7: del tercero en adelante se suma con los botones + de la cabina.

Tecla musical (`accion: 'musical'`): `modo` (una_vez, loop, intro_loop, mantener, azar, secuencia), `sonidos`, `vol` (0-150), `entrada` y `salida` en segundos, `retoque`, `grupo` y `alSoltar`. Los archivos de más de 6 MB suenan en directo, salvo en intro_loop.

Sin la ventana del proyector, los videos se reproducen con sonido en "Al aire", para mirar o ensayar. Si esa ventana se abrió alguna vez desde que se cargó la página, la cabina ya no los reproduce.

Al cambiar de versión, cambiarla también en los `?v=` de `index.html`: GitHub Pages deja que el navegador guarde cada archivo 10 minutos, y sin eso se mezclan archivos viejos y nuevos.

Reglas:
- **Versión** en `index.html` (meta) y `app.json`, iguales. Se actualiza sola, salvo con el proyector abierto, el Macrodeck conectado o editando.
- **Nada del show real sin cifrar en el repo**: se publica en una web abierta. Lo único que va es `avance/`, cifrado. La clave no se escribe nunca en el repo ni en los commits.
- El mapa de teclas de la e-Paper tarda unos 15 s en redibujar: no cambiarlo durante el show. En votación solo cambian OLED y LEDs.
- No tiene avisos push ni ícono para la tablet: no se usa ahí.
- Al actualizarse, el `sw.js` de D&D borra las cachés de las otras apps del mismo sitio. New Year repone la suya al abrir con internet y el chequeo lo confirma.

Teclado: Espacio o flecha derecha = GO, flecha izquierda = Volver, B = negro, L = logo, Esc = cortar todo, Q W E R T y A S D F G = las 10 teclas.

Ganadores: toda filmina con `rol: "ganador"` y todo premio en fase ganador llevan confeti (9 s, `NY.confeti` en `escena.js`) y entran sin sonido propio, salvo que se les elija una música. Los efectos se tocan a mano. Sin ventana de proyector, el confeti se ve en "Al aire".
