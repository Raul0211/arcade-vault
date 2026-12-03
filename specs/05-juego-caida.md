# SPEC 05 — Juego jugable: CAÍDA

> **Estado:** Implementado
> **Depende de:** SPEC 03, SPEC 04
> **Fecha:** 2026-12-03
> **Objetivo:** Portar el Tetris de `references/started-games/03-tetris/` a un motor TypeScript en canvas para el juego `CAÍDA`, jugable en el Reproductor y con su puntuación guardada en el leaderboard de Supabase.

## Por qué existe esta spec

CAÍDA es el segundo juego real de Arcade Vault, después de ASTEROIDES (SPEC 03). Viene de `references/started-games/03-tetris/`: `index.html` (62 líneas), `game.js` (332) y `style.css` (236).

Al revisar la referencia aparecieron varias cosas que condicionan el trabajo:

- **`game.js` no se puede usar tal cual en React.** Usa globales (`board`, `current`, `score`…), lee el DOM con `document.getElementById`, registra un `keydown` en `document` que nunca se elimina y tiene un `requestAnimationFrame` que solo se cancela al pausar o perder.
- **Tiene 8 piezas, no 7.** Además de I, O, T, S, Z, J y L, incluye la **tuerca** (`N`): un anillo de 3×3 con el hueco en el centro. Ni la guía del skill ni la leyenda del `index.html` la mencionan. Esta spec toma `game.js` como fuente de verdad.
- **El HUD vive en el DOM:** `#score`, `#lines`, `#level`, un segundo canvas `#next-canvas` de 120×120 para la vista previa, el `#overlay` de pausa y de game over y el botón `Reiniciar`. Todo pasa al canvas principal o desaparece.
- **Tiene pausa interna** (`togglePause` con `KeyP` y overlay `PAUSA`), que se sustituye por la pausa de React.
- **La gravedad acumula milisegundos sin límite** (`dropAccum += ts - lastTime`). Al volver de otra pestaña, la pieza cae de golpe.
- **El tablero no es 4:3** (300×600) y el CRT sí lo es, así que el tablero va centrado en un mundo de 800×600 con dos paneles laterales.
- **Tiene un tema claro/oscuro guardado en `localStorage`** (`tetris-theme`), que se elimina: el tema es el neón de la app.
- **El movimiento depende de la auto-repetición del sistema operativo** (cada `keydown` mueve una celda). El port usa un DAS propio.

La fila `caida` del catálogo (CAÍDA, PUZZLE, `cover-tetro`, magenta) ya describe este juego ("encaja las piezas… cada 10 líneas"), su portada son tetrominós y no tiene marcas en `scores`. Se reutiliza sin cambiar el `id`.

## Alcance

**Entra:**

- **Registro genérico** (`games/registry.ts`, `components/game-player.tsx`):
  - `PLAYABLE_GAMES` pasa a `Partial<Record<string, PlayableGame>>` con `PlayableGame = { Component: ComponentType<GameCanvasProps>; controls: string }`.
  - La leyenda bajo el CRT se lee de `controls`.
  - `asteroides` migra con su texto actual `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`, sin cambios visibles.
- **Catálogo** (tabla `games`, migración `update_game_caida` con `apply_migration`):
  - La fila `caida` se mantiene con `short` y `long` reescritos según el juego real. Se mantienen `id`, `title`, `cover`, `cat`, `color`, `best`, `plays` y `sort_order`.
- **Motor** (`games/caida/types.ts`, `games/caida/engine.ts`), portado de `game.js`:
  - Sin React y sin globales: todo el estado vive en la instancia que crea `createTetrisEngine()`.
  - Tablero de `COLS = 10` × `ROWS = 20` con celdas de `BLOCK = 30` px (300×600).
  - Las 8 piezas de `PIECES`, con las mismas matrices, incluida la tuerca. Se eligen al azar con probabilidad 1/8 cada una, igual que `randomPiece()`, sin bolsa de 7.
  - Aparición en `x = floor(COLS/2) - floor(ancho/2)`, `y = 0`. Si la pieza nueva colisiona al aparecer, la partida termina.
  - Rotación en sentido horario (`rotateCW`) con wall kicks `[0, -1, 1, -2, 2]`.
  - Bloqueo inmediato, sin lock delay: la pieza se fija cuando la gravedad o la caída suave no pueden bajarla.
  - Puntuación:
    - Líneas: `LINE_SCORES = [0, 100, 300, 500, 800]` multiplicado por el nivel **anterior** a sumar las líneas.
    - Caída suave: +1 por celda.
    - Caída instantánea: +2 por celda recorrida.
  - Nivel `floor(líneas / 10) + 1`.
  - Gravedad `max(0.1, 1 - (nivel - 1) * 0.09)` s (igual que los `max(100, 1000 - (nivel-1)*90)` ms de la referencia). Se acumula con el `dt` del bucle y, al cumplirse, `dropAccum = 0`, como en la referencia.
  - Ghost piece: silueta en la posición de caída (`ghostY`) con alpha 0,2.
  - Mundo lógico fijo de 800×600 (4:3):
    - Tablero centrado en `x = 250`, `y = 0`, con borde magenta.
    - Panel izquierdo (x 0–250) con `SCORE`, `LÍNEAS` y `NIVEL`.
    - Panel derecho (x 550–800) con `SIGUIENTE` y la vista previa en una caja de 4×4 celdas de 30 px (120×120), centrada como en `drawNext()`.
  - HUD dibujado en el canvas: `SCORE`, `LÍNEAS`, `NIVEL` y `SIGUIENTE`.
  - Sin overlays de game over, pausa ni reinicio en el canvas: el fin lo gestiona el modal React y la pausa el overlay `EN PAUSA`.
  - El estado `gameover` (la pieza nueva colisiona al aparecer) llama a `onGameOver(score)` una sola vez por partida.
  - Bucle `requestAnimationFrame` con `dt` en segundos, limitado a 50 ms. La gravedad y el DAS acumulan ese `dt`.
  - Los listeners de teclado se registran al arrancar, y `destroy()` los elimina y cancela el rAF.
- **Recolor neón:**
  - I cian `#00f5ff`, O amarillo `#f5ff00`, T magenta `#ff006e`, S verde `#00ff88`, Z magenta claro `#ff4fa0`, J azul `#4d7cff`, L naranja `#ff7700` y tuerca `#e6e9ff`.
  - Cada bloque mantiene la franja de brillo superior de `drawBlock` (`rgba(255,255,255,0.12)`, 4 px).
  - Borde del tablero en magenta `#ff006e`, el color del juego. Rejilla interior tenue (`rgba(255,255,255,0.06)`, 0,5 px).
  - HUD en blanco `#ffffff`, con las etiquetas en magenta.
  - Glow suave con `shadowBlur` en las piezas y en el borde del tablero. El ghost no tiene glow.
- **Escalado:** buffer multiplicado por `devicePixelRatio` con `setTransform`. La física no depende del tamaño de pantalla.
- **Componente** `components/games/caida-canvas.tsx` (`"use client"`) con `GameCanvasProps`, con el mismo patrón que `asteroides-canvas.tsx`:
  - crear y destruir el motor en `useEffect`;
  - callbacks en refs;
  - sincronizar `paused`, `endRequested` y `runId`;
  - pausa automática con `visibilitychange` y `blur`;
  - aviso `REQUIERE TECLADO`;
  - `aria-label="Partida de CAÍDA"`.
- **Registro:** entrada `caida` en `PLAYABLE_GAMES` con la leyenda `← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA`.
- **Teclado:**
  - `P` y `Escape` piden la pausa con `onPauseRequest`.
  - `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp` y `Space` llaman a `preventDefault()` solo mientras se juega. `KeyX` también rota, pero no lleva `preventDefault`.
  - Se ignoran los eventos cuyo destino es un `input`, `textarea` o `select`.
  - **DAS propio** para `←`, `→` y `↓`:
    - Al pulsar se actúa una vez al momento.
    - Si se mantiene, se espera `DAS_DELAY = 0.17` s y luego se repite cada `DAS_INTERVAL = 0.05` s, acumulando el `dt` del bucle.
    - Los `keydown` con `e.repeat` se ignoran. Si se pulsa `←` con `→` mantenida (o al revés), manda la última pulsada.
  - `↑`, `X` y `Space` actúan una vez por pulsación (se ignora `e.repeat`).
  - `clearInput()` vacía las teclas mantenidas y los acumuladores del DAS.
- **Leaderboard:** sin cambios de código. El modal `FIN DEL JUEGO` guarda con `submitScore({ gameId: "caida", … })` y el TOP 10 de `/juegos/caida` y `/salon` muestran las marcas reales.

**Fuera de alcance (para futuras specs):**

- Controles táctiles en pantalla.
- Sonido y música (la referencia no tiene).
- Hold (guardar pieza), bolsa de 7, lock delay, SRS, T-spins, combos y selector de nivel inicial. La referencia no los tiene.
- Tema claro/oscuro y `localStorage` de la referencia.
- Calcular `best` y `plays` desde `scores`.
- Rediseñar la portada `cover-tetro`.
- Tests automatizados (todavía no hay test runner).

## Modelo de datos

```sql
-- Migración: update_game_caida
update public.games set
  short = 'Encaja ocho piezas, tuerca incluida, y limpia líneas.',
  long  = 'Las piezas caen en un pozo de 10×20: las siete clásicas y la tuerca, un anillo con hueco que complica cualquier plan. Muévelas, rótalas y suéltalas de golpe guiándote por su silueta. Cada línea limpia suma puntos multiplicados por el nivel, y cada 10 líneas la caída se acelera.'
where id = 'caida';
```

El `id` no cambia, así que no hay que tocar `scores` ni redirigir rutas.

La fila respeta los `CHECK` de SPEC 04: `cat`, `cover like 'cover-%'` y `color`. `database.types.ts` no se regenera porque el esquema no cambia.

Registro:

```ts
// games/registry.ts
export interface PlayableGame {
  Component: ComponentType<GameCanvasProps>;
  /** Leyenda bajo el CRT. */
  controls: string;
}

export const PLAYABLE_GAMES: Partial<Record<string, PlayableGame>> = {
  asteroides: { Component: AsteroidesCanvas, controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA" },
  caida: { Component: CaidaCanvas, controls: "← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA" },
};
```

Contrato del motor:

```ts
// games/caida/types.ts
export type TetrisPhase = "playing" | "gameover";

export interface TetrisCallbacks {
  /** Se llama una sola vez por partida: al perder (la pieza nueva no cabe) o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. */
  onPauseRequest(): void;
}

export interface TetrisEngine {
  pause(): void;    // congela update() y el input; el último frame queda visible
  resume(): void;   // reanuda sin salto de dt
  restart(): void;  // nueva partida: tablero vacío, score 0, líneas 0, nivel 1, gravedad 1 s, piezas nuevas
  end(): void;      // termina ya y notifica onGameOver si no se había hecho
  destroy(): void;  // cancela el rAF y quita los listeners
}

// games/caida/engine.ts
export const WORLD_W = 800;
export const WORLD_H = 600;
export function createTetrisEngine(canvas: HTMLCanvasElement, callbacks: TetrisCallbacks): TetrisEngine;
```

Estado interno:

```ts
const COLS = 10, ROWS = 20, BLOCK = 30;
const BOARD_X = 250, BOARD_Y = 0;              // tablero 300×600 centrado
const LINE_SCORES = [0, 100, 300, 500, 800];
const DAS_DELAY = 0.17, DAS_INTERVAL = 0.05;   // s
// PIECES[1..8]: I, O, T, S, Z, J, L, N (tuerca) — matrices idénticas a game.js
// COLORS[1..8]: #00f5ff, #f5ff00, #ff006e, #00ff88, #ff4fa0, #4d7cff, #ff7700, #e6e9ff

interface Piece { type: number; shape: number[][]; x: number; y: number }
// board: number[ROWS][COLS] (0 = vacío, 1..8 = tipo)
// current, next: Piece; score, lines, level: number
// dropAccum, dropInterval: number (s)
// held: Set<string>; dasDir: "left" | "right" | null; dasTimer, downTimer: number
```

Convenciones:

- El estado de la partida vive solo en el motor. React recibe únicamente la puntuación final.
- La pausa tiene una única fuente de verdad: `paused` en `game-player.tsx`.
- Coordenadas del mundo lógico con el origen arriba a la izquierda, velocidades en px/s y `dt` en segundos. El tablero trabaja en celdas y se dibuja con el offset `BOARD_X`/`BOARD_Y`.
- Textos visibles en español y en mayúsculas. `SCORE` se mantiene en inglés, como en ASTEROIDES.

## Plan de implementación

1. **Registro genérico.** Refactor de `games/registry.ts` a `{ Component, controls }` y leyenda leída en `game-player.tsx` (`playable.controls`). ASTEROIDES se ve y se juega igual. `npm run build` pasa.
2. **Catálogo.** Aplicar la migración `update_game_caida` con el MCP de Supabase. Verificar con `execute_sql`. Revisar `get_advisors`. `/juegos/caida` muestra el Detalle con los textos nuevos (recompilar, por la caché `games`) y el Reproductor sigue en simulación.
3. **Tipos y motor.** `games/caida/types.ts` y `engine.ts` portando `game.js`:
   - `collide`, `rotateCW`, `tryRotate`, `merge`, `clearLines`, `ghostY`, `hardDrop`, `softDrop`, `lockPiece` y `spawn` como funciones de la closure.
   - `drawBlock(ctx, …)` con el offset del tablero. La vista previa se dibuja en el panel derecho, sin segundo canvas.
   - DAS, gravedad en segundos, recolor, HiDPI y `pause/resume/restart/end/destroy` según el contrato.
   - Todavía no se monta en ninguna parte. `npm run build` pasa.
4. **Componente canvas.** `components/games/caida-canvas.tsx`, copiando el patrón de `asteroides-canvas.tsx`.
5. **Registro.** Entrada `caida` con su leyenda. El Reproductor de `caida` pasa a ser el juego real.
6. **Verificación.** `npm run build` y repaso de los criterios en `npm run dev` con Playwright (consola, 375px, DPR 2, emulación táctil, guardado y leaderboard).

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de TypeScript ni de lint.
- [ ] La tabla `games` contiene la fila `caida` con los textos nuevos, y `get_advisors` no devuelve avisos `ERROR`.
- [ ] `/` muestra la tarjeta `CAÍDA` con la portada `cover-tetro`, y el chip `PUZZLE` la incluye.
- [ ] `/juegos/caida/jugar` muestra el canvas dentro del CRT: tablero centrado con borde magenta, `SCORE`, `LÍNEAS` y `NIVEL` a la izquierda y `SIGUIENTE` con la vista previa a la derecha, todo dibujado en el canvas y con las piezas en sus colores neón.
- [ ] La barra HUD de React muestra `Jugador`, `PAUSA`, `FIN` y `SALIR`, y la leyenda `← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA` bajo el CRT.
- [ ] `/juegos/asteroides/jugar` sigue mostrando su leyenda actual y se juega igual.
- [ ] En partidas largas aparecen las 8 piezas, incluida la tuerca (anillo 3×3 con hueco, en `#e6e9ff`).
- [ ] `←` y `→` mueven una celda al pulsar. Si se mantienen, empiezan a repetir tras unos 170 ms, a unas 20 celdas/s, igual en cualquier sistema operativo.
- [ ] `↑` y `X` rotan en sentido horario. Una pieza I vertical pegada a la pared rota gracias a los wall kicks.
- [ ] La silueta (ghost) muestra dónde caerá la pieza, semitransparente.
- [ ] Con el nivel 1, la pieza cae una celda por segundo.
- [ ] `↓` baja una celda y suma 1 punto por celda. Si la pieza ya no puede bajar, se fija.
- [ ] `ESPACIO` suelta la pieza de golpe y suma 2 puntos por celda recorrida (desde arriba en un tablero vacío, la primera pieza I horizontal, que ocupa la fila 1 de su matriz 4×4, baja 18 celdas y suma 2 × 18 = 36).
- [ ] Con el nivel 1, una línea suma 100, dos 300, tres 500 y cuatro 800. Con el nivel 2, una línea suma 200.
- [ ] Al llegar a 10 líneas, `NIVEL` pasa a 2 y la gravedad a 0,91 s. Con el nivel 11 o superior, la gravedad es de 0,1 s.
- [ ] Cuando la pieza nueva no cabe al aparecer, se abre directamente el modal `FIN DEL JUEGO` con la misma puntuación que mostraba el canvas, sin overlays del canvas.
- [ ] `FIN` a mitad de partida detiene el juego y abre el modal con la puntuación actual.
- [ ] `GUARDAR PUNTUACIÓN` pasa por `GUARDANDO…` hasta `¡GUARDADO!`, y la marca aparece en el TOP 10 de `/juegos/caida` y en la pestaña `CAÍDA` de `/salon` sin reiniciar el servidor.
- [ ] Escribir en el campo de iniciales del modal no mueve ni activa nada del juego.
- [ ] `JUGAR DE NUEVO` reinicia la partida con el tablero vacío, score 0, líneas 0, nivel 1 y una pieza nueva.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego con `EN PAUSA`, y al reanudar la pieza no cae de golpe ni se mueve sola, aunque se soltara una flecha durante la pausa.
- [ ] Cambiar de pestaña durante la partida la deja en `EN PAUSA` al volver, sin que la pieza haya bajado.
- [ ] Mientras se juega, las flechas y `Space` no hacen scroll en la página.
- [ ] Tras `SALIR`, pulsar teclas en el Detalle no da errores, y al volver a entrar no hay bucles duplicados.
- [ ] En `npm run dev` (StrictMode) la partida corre a velocidad normal, con un solo bucle.
- [ ] Con `devicePixelRatio` 2 el canvas se ve nítido.
- [ ] A 375px de ancho no hay scroll horizontal y el canvas mantiene 4:3.
- [ ] Con emulación táctil el CRT muestra `REQUIERE TECLADO` y el juego no arranca.
- [ ] Los juegos que siguen en simulación no cambian.
- [ ] `/juegos/caida/jugar` no deja errores ni avisos de hidratación en consola.

## Decisiones

- **Sí:** motor TypeScript sin React con `create/pause/resume/restart/end/destroy`, como en SPEC 03.
- **No:** iframe con el `game.js` original ni lógica dentro de un `useEffect`.
- **Sí:** registro genérico `{ Component, controls }` como paso 1. Con dos juegos, la leyenda fija de ASTEROIDES sería incorrecta.
- **Sí:** reutilizar la fila `caida` sin cambiar el `id` ni el título. Ya describe este juego, su portada son tetrominós y no tiene marcas.
- **No:** fila nueva. Habría dos juegos de bloques que caen en el catálogo.
- **No:** renombrar `caida`. No aporta nada y obligaría a gestionar el 404 del id viejo.
- **Sí:** reescribir `short` y `long` para describir el juego real (tuerca, silueta, caída instantánea, nivel cada 10 líneas), como en SPEC 03.
- **Sí:** mundo de 800×600 con el tablero de 300×600 centrado, sin escalar, y dos paneles laterales. El CRT queda simétrico y se conserva el `BLOCK = 30` de la referencia.
- **No:** tablero a la izquierda con un solo panel.
- **Sí:** HUD en el canvas (`SCORE`, `LÍNEAS`, `NIVEL`, `SIGUIENTE`) y `Jugador` y los botones en React (modo híbrido de SPEC 03). `SCORE` en inglés por coherencia con ASTEROIDES.
- **Sí:** `gameover` (la pieza nueva no cabe) → modal `FIN DEL JUEGO` y `submitScore`. No hay overlays de fin en el canvas. El juego no tiene estado `win`.
- **Sí:** la pausa vive en React. Se eliminan `togglePause` y el overlay `PAUSA` de la referencia.
- **Sí:** DAS propio (170 ms de espera y 50 ms de repetición) para `←`, `→` y `↓`, acumulado con el `dt` del bucle. La velocidad no depende del sistema operativo y se para en pausa.
- **No:** usar la auto-repetición del sistema operativo (`e.repeat`) como la referencia.
- **Sí:** leyenda `← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA`. `X` sigue rotando, pero no aparece en la leyenda.
- **Sí:** solo teclado, con el aviso `REQUIERE TECLADO` en táctil. La referencia no usa ratón.
- **Sí:** mantener la tuerca (8 piezas con probabilidad 1/8). Es lo que hace `game.js` y le da identidad propia al juego.
- **Sí:** mantener la silueta (ghost), los wall kicks `[0, -1, 1, -2, 2]` y los puntos por caída (+1 suave, +2 instantánea), tal como están en `game.js`.
- **No:** añadir mecánicas que la referencia no tiene (hold, bolsa de 7, lock delay, SRS).
- **Sí:** recolor neón con un color por pieza (I cian, O amarillo, T magenta, S verde, Z `#ff4fa0`, J `#4d7cff`, L `#ff7700`, tuerca `#e6e9ff`) y el borde del tablero en magenta, el color del juego.
- **No:** limitarse a los 4 tokens. Habría dos piezas por color y costaría distinguirlas.
- **No:** sonido. La referencia no tiene.
- **No:** el tema claro/oscuro con `localStorage`. Lo sustituye el neón de la app.
- **Sí:** `game.js` es la fuente de verdad, por encima del README, el CLAUDE.md y la leyenda del `index.html` de la referencia.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| StrictMode duplica el bucle o los listeners. | Motor creado en `useEffect` y `destroy()` en la limpieza. |
| Los callbacks de React recrean el motor. | Callbacks en refs; el efecto de creación solo depende del montaje. |
| Salto de `dt` al reanudar. | `startLoop()` resetea `lastTime` y `dt` se limita a 50 ms. |
| `onGameOver` se notifica dos veces (`end()` justo tras perder). | Bandera `gameOverNotified` por partida, reseteada en `restart()`. |
| `submitScore` devuelve `JUEGO NO ENCONTRADO`. | La fila `caida` ya existe. La migración solo actualiza textos. |
| Los textos nuevos no aparecen por la caché `games`. | Recompilar tras la migración (aceptado en SPEC 04). |
| Las fuentes de `next/font` no se pueden usar en `ctx.font`. | `getComputedStyle(canvas).fontFamily` con `monospace` como alternativa. |
| Una tecla queda "mantenida" si se suelta durante la pausa o fuera de la ventana, y la pieza se mueve sola al reanudar. | `clearInput()` en `pause`, `resume`, `restart`, `destroy` y `gameover` vacía `held` y los acumuladores del DAS. |
| Con `↓` mantenida, la pieza se fija y la siguiente empieza a bajar enseguida. | Es el comportamiento de la referencia con auto-repetición. Se acepta. |
| Al pasar a acumular segundos, la gravedad cambia de ritmo. | `dropInterval` se calcula en segundos con la misma fórmula y se mantiene `dropAccum = 0` al cumplirse, igual que en la referencia. |
| La tuerca (3×3 simétrica) no cambia al rotar y su hueco no se puede rellenar desde arriba. | Es el diseño de `game.js`. Se acepta y se describe en los textos del catálogo. |

## Qué **no** entra en esta spec

- Controles táctiles en pantalla.
- Sonido y música.
- Hold, bolsa de 7, lock delay, SRS, T-spins, combos y selector de nivel inicial.
- Tema claro/oscuro y `localStorage` de la referencia.
- Calcular `best` y `plays` desde `scores`.
- Rediseñar la portada `cover-tetro`.
- Tests automatizados (todavía no hay test runner).

Cada uno de estos, si llega, irá en su propia spec.
