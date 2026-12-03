# Checklist de port (y de juego desde cero)

Sirve para hacer el inventario de la Fase 1 y para escribir el "Por qué existe esta spec", el alcance y los riesgos.

Los juegos de referencia (`references/started-games/<carpeta>/`) son páginas HTML sueltas. Ninguno se puede montar tal cual en React.

## Inventario de una referencia

Lee `index.html`, los `<script>` en el orden en que se cargan y `style.css`. **`game.js` manda** sobre README y CLAUDE.md, que pueden estar desactualizados: en `02-asteroids` faltaba toda la clase `PowerUp`. Anota los recuentos reales de líneas con `wc -l`.

Para cada punto, la tabla da el problema y la solución del patrón de ASTEROIDES.

| Qué buscar en la referencia | Problema en React | Solución en el port |
| --- | --- | --- |
| Globales (`canvas`, `ctx`, `let score…`, `document.getElementById`) | Estado compartido entre montajes y acceso al DOM en módulo | Todo el estado en la closure de `create<Name>Engine`. El canvas llega como parámetro y `ctx` se pasa a cada `draw(ctx)` |
| `addEventListener` en `window`/`document` sin quitar | Listeners vivos tras `SALIR` y duplicados con StrictMode | Registrarlos al crear el motor y quitarlos en `destroy()` |
| `requestAnimationFrame` sin cancelar o bucle que siempre corre | Bucles duplicados y CPU gastada en pausa | `rafId`, `startLoop`/`stopLoop`. El bucle se para en pausa |
| `e.key` (`'p'`, `'P'`, `'ArrowLeft'`) | Depende del layout y de mayúsculas | Normalizar a `e.code` (`KeyP`, `ArrowLeft`, `Space`) |
| Teclas sin filtro de destino | Escribir las iniciales en el modal mueve el juego | `isEditableTarget()` al principio de cada handler |
| `preventDefault` ausente o en todas las teclas | Scroll con flechas/Space, o teclado bloqueado fuera del juego | `preventDefault` solo para `GAME_KEYS` y solo mientras se juega |
| HUD, overlays o botones en el DOM (`#score`, `#overlay`, `restart-btn`) | El Reproductor solo muestra `Jugador` | Dibujar el HUD en el canvas y eliminar overlays y botones |
| Overlay `GAME OVER` / reinicio con tecla | Compite con el modal React | Eliminarlo y llamar a `onGameOver(score)` una vez (`gameOverNotified`) |
| Estados finales extra (`win`) | Partida terminada sin modal | También llaman a `enterGameOver()` u otro equivalente que notifique |
| Pausa interna (`isPaused`, `togglePause`, overlay de pausa, menús en pausa) | Dos fuentes de verdad para la pausa | Eliminarla. `P`/`Escape` llaman a `onPauseRequest` y React llama a `pause()`/`resume()` |
| `dt` sin límite o temporizadores en ms (`dropAccum`) | Salto al volver de otra pestaña | `dt` en segundos limitado a 0,05. Los temporizadores acumulan ese `dt` |
| Tamaño de canvas fijo no 4:3 | Se deforma dentro del `.crt-screen` 4:3 | Mundo lógico 4:3 (800×600) con el tablero y un panel dentro |
| Canvas secundarios (preview de pieza) | Un solo `<canvas>` por juego | Dibujar la preview en un área del canvas principal |
| Ratón (`mousemove`, `click`) | Coordenadas en píxeles CSS, no en el mundo | `(e.clientX - rect.left) * WORLD_W / rect.width`. Listeners en el canvas, quitados en `destroy()` |
| Imágenes y sprites (`new Image`, offscreen canvas) | Rutas relativas que no existen en Next | Copiar a `public/games/<id>/`, cargar con `Promise` antes de `startLoop()` y dibujar `CARGANDO` mientras tanto. Comprobar `destroyed` al resolver |
| Sonido (`new Audio`, `cloneNode().play()`) | Autoplay bloqueado, rutas | Fuera de alcance por defecto. Si entra: `public/games/<id>/sounds/` y `play().catch(() => {})` |
| `localStorage`, tema claro/oscuro | Fuera del sistema de la app | Eliminar. Las puntuaciones van a Supabase y el tema es el neón de la app |
| Colores blanco y negro o propios | Desentona con Arcade Vault | Recolor con los tokens neón y `shadowBlur` |
| `Math.random`/`window` en nivel de módulo | Errores de hidratación | Nada se ejecuta fuera de `create<Name>Engine`, que corre en `useEffect` |
| Fuente CSS en el canvas | `next/font` genera nombres | `hudFamily` con `getComputedStyle(canvas).fontFamily` |

## Notas por referencia (revisadas el 2026-12-02; verifícalas de nuevo)

### `02-asteroids`: ya portado (SPEC 03)

Es el modelo a copiar: `games/asteroides/` y `components/games/asteroides-canvas.tsx`.

### `03-tetris`

- `game.js` tiene 332 líneas, más `index.html` y `style.css`.
- **Constantes**: `COLS=10`, `ROWS=20`, `BLOCK=30` (tablero de 300×600), `COLORS`, `PIECES` y `LINE_SCORES=[0,100,300,500,800]` multiplicado por `level`. `dropInterval = max(100, 1000 - (level-1)*90)` ms.
- **HUD en el DOM**: `#score`, `#lines`, `#level`, `#next-canvas` (120×120), `#overlay` y `restart-btn`. Todo pasa al canvas. Propuesta: mundo 800×600 con el tablero escalado a 600 de alto y un panel lateral con `SCORE`, `LÍNEAS`, `NIVEL` y `SIGUIENTE`.
- **Input**: `keydown` en `document` con `e.code`, sin estado de teclas mantenidas.
  - ← y → mueven, ↓ hace caída suave y ↑/`KeyX` rotan.
  - Space hace caída instantánea (con `preventDefault`) y `KeyP` llama a `togglePause()`.
  - Hay que decidir si hay auto-repetición, que hoy depende del sistema operativo con `e.repeat`.
- **Gravedad** con `dropAccum` en ms, sin límite de `dt`.
- **Fin**: `spawn()` colisiona, luego `endGame()` y el overlay. Ese punto pasa a `onGameOver`.
- **Extras**: ghost piece (`ghostY`) y un toggle de tema con `localStorage` (`tetris-theme`), que se elimina.
- **Fila candidata**: `caida` (PUZZLE, `cover-tetro`, magenta).

### `04-arkanoid`

- **Archivos**: `game.js` (268 líneas) + `levels.js` (50, 5 niveles con multiplicador de velocidad) + `assets/spritesheet.js` (66) + `assets/spritesheet-breakout.png` + `assets/sounds/{ball-bounce,break-sound}.mp3`. Tiene sus propias `specs/` y `CLAUDE.md`.
- **Globales** cargados en orden: `SPRITES`, `EXPLOSION_FRAMES`, `loadSpritesheet(cb)` asíncrono, `LEVELS`. Las entidades son objetos planos (`paddle`, `ball`, `blocks`, `explosions`).
- **Input**:
  - `keys` usa **`e.key`**; `p`/`P`/`Escape` alterna `isPaused`.
  - `mousemove` mueve la pala.
  - `click` en pausa elige nivel en botones dibujados en el canvas. Ese selector desaparece con la pausa de React.
- **Bucle** siempre activo, sin límite de `dt`.
- **Puntuación**: `score += 10` por bloque.
- **Estados**: `gameState = 'playing' | 'gameover' | 'win'` (tras el nivel 5), ambos con overlay en el canvas. `win` también debe llamar a `onGameOver`.
- **Decisiones típicas**:
  - sprites a `public/games/<id>/` o redibujo neón vectorial;
  - sonido dentro o fuera;
  - ratón como extra.
- **Fila candidata**: `bloque-buster` (ARCADE, `cover-bricks`, cyan).

## Juego desde cero

Mismo contrato y mismo patrón, sin inventario. Antes de escribir la spec, la Fase 2 tiene que cerrar:

- **Objetivo** del jugador y **condición de fin** (la que llama a `onGameOver`).
- **Puntuación**: qué suma y cuánto, con números.
- **Progresión**: niveles, velocidad o densidad, con números.
- **Entidades** y **constantes** (tamaños, velocidades en px/s, vidas).
- **Controles** en `e.code` y la leyenda.
- **Paleta neón** por entidad.

Si alguno de estos puntos no se puede responder, la spec no se escribe. Haz otro bloque de preguntas.
