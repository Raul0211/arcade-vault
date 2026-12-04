# SPEC 06 — Juego jugable: BLOQUE BUSTER

> **Estado:** Implementado
> **Depende de:** SPEC 03, SPEC 04
> **Fecha:** 2026-12-03
> **Objetivo:** Portar el Arkanoid de `references/started-games/04-arkanoid/` a un motor TypeScript en canvas para el juego `BLOQUE BUSTER`, jugable en el Reproductor y con su puntuación guardada en el leaderboard de Supabase.

## Por qué existe esta spec

BLOQUE BUSTER es el tercer juego real de Arcade Vault, después de ASTEROIDES (SPEC 03) y CAÍDA (SPEC 05). Viene de `references/started-games/04-arkanoid/`: `index.html` (18 líneas), que carga en orden `assets/spritesheet.js` (66), `levels.js` (50) y `game.js` (268), más `assets/spritesheet-breakout.png` y `assets/sounds/{ball-bounce,break-sound}.mp3`.

Al revisar la referencia aparecieron varias cosas que condicionan el trabajo:

- **`game.js` no se puede usar tal cual en React.** Usa globales (`paddle`, `ball`, `blocks`, `score`, `lives`…), los scripts se comparten por variables globales (`SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION`, `loadSpritesheet`, `LEVELS`), registra `keydown`/`keyup` en `document` y `click`/`mousemove` en el canvas sin quitarlos nunca, y el `requestAnimationFrame` corre siempre, también en pausa y tras el fin.
- **El input usa `e.key`** (`ArrowLeft`, `p`, `P`, `Escape`) y no llama nunca a `preventDefault`. Se normaliza a `e.code`.
- **`dt` no tiene límite.** Al volver de otra pestaña la pelota salta de golpe y puede atravesar la pala o los bloques.
- **Tiene pausa interna** (`isPaused` con `P`/`Escape` y overlay `PAUSA`) que además contiene un **selector de nivel** con 5 botones dibujados en el canvas y un listener `click`. Desaparecen los dos: la pausa la lleva React.
- **Tiene dos estados finales**, `gameover` (0 vidas) y `win` (limpiar el nivel 5), cada uno con su overlay en el canvas (`GAME OVER`, `¡Completaste el juego!`). Ninguno avisa a nadie. En el port, los dos abren el modal de React.
- **Dibuja con un spritesheet pixel-art** cargado de forma asíncrona y explosiones de 4 frames. Se sustituye por primitivas vectoriales neón, como ASTEROIDES y CAÍDA, así que no hay carga asíncrona.
- **Tiene sonido** (`new Audio(...).cloneNode().play()` en cada rebote y rotura), que queda fuera de alcance.
- **El `CLAUDE.md` de la referencia está desactualizado:** dice que la pala mide 162 px (en `game.js` mide 81; 162 es el ancho del sprite), que `currentLevel` es 0-indexed (es 1-indexed), que `gameState` tiene un estado `paused` (es el booleano `isPaused`) y que los niveles tienen `ballSpeedMultiplier` (se llama `speed`). Esta spec toma `game.js` y `levels.js` como fuente de verdad.
- **El canvas ya es de 800×600 (4:3)**, igual que el `.crt-screen`, así que la disposición del mundo se conserva tal cual.

La fila `bloque-buster` del catálogo (BLOQUE BUSTER, ARCADE, `cover-bricks`, cyan) ya describe un rompe-bloques ("rebota la pelota y destruye muros de neón"), su portada son ladrillos y no tiene marcas en `scores`. Se reutiliza sin cambiar el `id`.

## Alcance

**Entra:**

- **Catálogo** (tabla `games`, migración `update_game_bloque_buster` con `apply_migration`):
  - La fila `bloque-buster` se mantiene con `short` y `long` reescritos según el juego real. Se mantienen `id`, `title`, `cover`, `cat`, `color`, `best`, `plays` y `sort_order`.
- **Motor** (`games/bloque-buster/types.ts`, `games/bloque-buster/levels.ts`, `games/bloque-buster/engine.ts`), portado de `game.js` y `levels.js`:
  - Sin React y sin globales: todo el estado vive en la instancia que crea `createBreakoutEngine()`. `LEVELS` se exporta como constante de módulo inmutable (solo datos, sin efectos).
  - Mundo lógico fijo de 800×600 (4:3), el mismo que la referencia. Sin paneles: el HUD va en una franja superior sobre el muro.
  - **Pala:** 81×14 en `y = 560`, centrada al empezar (`x = (800 - 81) / 2`). Velocidad con teclado `PADDLE_SPEED = 400` px/s, limitada a `[0, 800 - 81]`.
  - **Pelota:** 16×16 (caja AABB). Velocidad base `(200, -300)` px/s multiplicada por `speed` del nivel. Sale sola, sin saque, desde encima del centro de la pala (`x = pala.x + (81 - 16) / 2`, `y = 560 - 16`) hacia arriba a la derecha.
  - **Rebotes:**
    - Paredes izquierda, derecha y superior: se recoloca la pelota en el borde y se invierte la componente correspondiente (`vx = ±|vx|`, `vy = |vy|`).
    - Pala: si `vy > 0`, hay solape horizontal y el borde inferior de la pelota está entre `pala.y` y `pala.y + 14 + 8`, la pelota se coloca sobre la pala y `vy = -|vy|`. `vx` no cambia: el ángulo es siempre el mismo, como en la referencia.
    - Bloques: colisión AABB; se rompe **un solo bloque por frame** (por subpaso), suma `+10` y se invierte `vy`.
  - **Muro:** rejilla de 10 columnas × 6 filas de bloques de 64×24 con origen en `x = 80`, `y = 80`.
  - **Niveles** (`levels.js`, idénticos):
    1. Muro completo: 60 bloques, `speed = 1.00`.
    2. Pirámide: 40 bloques, `speed = 1.10`.
    3. Ajedrez (`(col + row) % 2 === 0`): 30 bloques, `speed = 1.21`.
    4. Muro con huecos (`gaps4`): 39 bloques, `speed = 1.33`.
    5. Marco con cruz (col 4 y fila 2): 39 bloques, `speed = 1.46`.
  - Al romper el último bloque de un nivel < 5 se carga el siguiente: muro nuevo, explosiones vacías, pelota sobre la pala con la velocidad del nivel nuevo. La pala no se mueve, y `score` y `lives` se conservan.
  - Al romper el último bloque del nivel 5, la fase pasa a `win`.
  - **Vidas:** 3. Si la pelota sale por abajo (`y > 600`) se pierde una; si quedan, la pelota vuelve sobre la pala con la velocidad del nivel actual; si no, la fase pasa a `gameover`.
  - **Explosión:** al romper un bloque, un destello vectorial de su color que dura `EXPLOSION_DURATION = 0.15` s, acumulado con `dt` (se expande y se desvanece en lugar de los 4 frames del sprite).
  - **Física en subpasos:** cada `update(dt)` se divide en subpasos de como máximo `1/120` s para que la pelota no atraviese la pala ni los bloques en los frames largos. Las reglas de cada subpaso son las de la referencia.
  - HUD dibujado en el canvas, en la franja superior (`y = 10`): `SCORE` a la izquierda, `NIVEL N/5` centrado y las vidas como pelotas neón (16 px, separadas 4 px) a la derecha.
  - Sin overlays de game over, victoria, pausa ni reinicio en el canvas: el fin lo gestiona el modal React y la pausa el overlay `EN PAUSA`.
  - Los estados `gameover` (0 vidas) y `win` (nivel 5 limpio) llaman a `onGameOver(score)` una sola vez por partida.
  - Bucle `requestAnimationFrame` con `dt` en segundos, limitado a 50 ms. La duración de las explosiones acumula ese `dt`.
  - Los listeners de teclado y ratón se registran al arrancar, y `destroy()` los elimina y cancela el rAF.
- **Recolor neón:**
  - Bloques según su color en `levels.js`: `red` → `#ff3b3b`, `yellow` → `#f5ff00`, `cyan` → `#00f5ff`, `magenta` → `#ff006e`, `hotpink` → `#ff4fa0`, `green` → `#00ff88`, `gray` → `#8a8fa8`. Relleno del color con alpha 0,85, borde de 1 px del mismo color y una franja de brillo superior (`rgba(255,255,255,0.18)`, 3 px). Separación de 2 px entre bloques para que se lea la rejilla.
  - Pala en cian `#00f5ff`, el color del juego, con el glow más intenso de la escena.
  - Pelota en blanco `#ffffff` con glow cian.
  - Explosión en el color del bloque roto.
  - HUD en blanco `#ffffff`, con las etiquetas en cian; las vidas son pelotas blancas con glow cian.
  - Glow suave con `shadowBlur` dentro de `save()`/`restore()`.
- **Escalado:** buffer multiplicado por `devicePixelRatio` con `setTransform`. La física no depende del tamaño de pantalla.
- **Componente** `components/games/bloque-buster-canvas.tsx` (`"use client"`, `BloqueBusterCanvas`) con `GameCanvasProps`, con el mismo patrón que `asteroides-canvas.tsx`:
  - crear y destruir el motor en `useEffect`;
  - callbacks en refs;
  - sincronizar `paused`, `endRequested` y `runId`;
  - pausa automática con `visibilitychange` y `blur`;
  - aviso `REQUIERE TECLADO`;
  - `aria-label="Partida de BLOQUE BUSTER"`.
- **Registro:** entrada `bloque-buster` en `PLAYABLE_GAMES` con la leyenda `← → MOVER · RATÓN MOVER · P PAUSA`.
- **Teclado:**
  - `P` y `Escape` piden la pausa con `onPauseRequest`.
  - `ArrowLeft` y `ArrowRight` llaman a `preventDefault()` solo mientras se juega. Mueven la pala mientras están mantenidas (estado `keys` con `keydown`/`keyup`, como la referencia).
  - Se ignoran los eventos cuyo destino es un `input`, `textarea` o `select`.
  - `clearInput()` suelta las teclas mantenidas.
- **Ratón:** `mousemove` sobre el canvas centra la pala en el cursor (`x = ratónX - 81 / 2`, limitado a `[0, 800 - 81]`), como en la referencia. Las coordenadas se convierten al mundo lógico con `getBoundingClientRect` (`(e.clientX - rect.left) * WORLD_W / rect.width`). Se ignora en pausa y tras el fin. Los listeners van en el canvas y se eliminan en `destroy()`. El aviso táctil no cambia.
- **Leaderboard:** sin cambios de código. El modal `FIN DEL JUEGO` guarda con `submitScore({ gameId: "bloque-buster", … })` y el TOP 10 de `/juegos/bloque-buster` y `/salon` muestran las marcas reales.

**Fuera de alcance (para futuras specs):**

- Controles táctiles en pantalla.
- Sonido y música (la referencia tiene dos efectos mp3 que no se portan).
- Spritesheet pixel-art y sus explosiones de 4 frames.
- Selector de nivel en pausa (va con la pausa interna de la referencia).
- Saque manual, ángulo de rebote según el punto de impacto en la pala, power-ups, bloques con varios golpes y niveles más allá del 5. La referencia no los tiene.
- Calcular `best` y `plays` desde `scores`.
- Rediseñar la portada `cover-bricks`.
- Tests automatizados (todavía no hay test runner).

## Modelo de datos

```sql
-- Migración: update_game_bloque_buster
update public.games set
  short = 'Rebota la pelota y derriba cinco muros de neón.',
  long  = 'Mueve la pala con las flechas o con el ratón y rebota la pelota contra muros de bloques de neón. Cada bloque roto suma 10 puntos. Son cinco muros, cada uno con su patrón (completo, pirámide, ajedrez, muro con huecos y marco con cruz), y en cada uno la pelota va un 10 % más rápida. Tienes tres vidas: si la pelota cae, pierdes una. Derriba el quinto muro para cerrar la partida.'
where id = 'bloque-buster';
```

El `id` no cambia, así que no hay que tocar `scores` ni redirigir rutas.

La fila respeta los `CHECK` de SPEC 04: `cat`, `cover like 'cover-%'` y `color`. `database.types.ts` no se regenera porque el esquema no cambia.

Registro:

```ts
// games/registry.ts
export const PLAYABLE_GAMES: Partial<Record<string, PlayableGame>> = {
  asteroides: { … },
  caida: { … },
  "bloque-buster": {
    Component: BloqueBusterCanvas,
    controls: "← → MOVER · RATÓN MOVER · P PAUSA",
  },
};
```

Contrato del motor:

```ts
// games/bloque-buster/types.ts
export type BreakoutPhase = "playing" | "gameover" | "win";

export interface BreakoutCallbacks {
  /** Se llama una sola vez por partida: al perder la última vida, al limpiar el nivel 5 o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. */
  onPauseRequest(): void;
}

export interface BreakoutEngine {
  pause(): void;    // congela update() y el input; el último frame queda visible
  resume(): void;   // reanuda sin salto de dt
  restart(): void;  // nueva partida: nivel 1, score 0, 3 vidas, pala centrada, pelota sobre la pala
  end(): void;      // termina ya y notifica onGameOver si no se había hecho
  destroy(): void;  // cancela el rAF y quita los listeners
}

// games/bloque-buster/levels.ts
export type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
export interface LevelDef { speed: number; blocks: { col: number; row: number; color: BlockColor }[] }
export const LEVELS: readonly LevelDef[]; // los 5 niveles de levels.js, idénticos

// games/bloque-buster/engine.ts
export const WORLD_W = 800;
export const WORLD_H = 600;
export function createBreakoutEngine(canvas: HTMLCanvasElement, callbacks: BreakoutCallbacks): BreakoutEngine;
```

Estado interno:

```ts
const PADDLE_SPEED = 400;                       // px/s
const PADDLE_W = 81, PADDLE_H = 14, PADDLE_Y = 560;
const BALL_SIZE = 16;
const BASE_BALL_VX = 200, BASE_BALL_VY = -300;  // px/s, × LEVELS[n].speed
const BLOCK_COLS = 10, BLOCK_ROWS = 6, BLOCK_W = 64, BLOCK_H = 24;
const BLOCKS_ORIGIN_X = 80, BLOCKS_ORIGIN_Y = 80;
const BLOCK_SCORE = 10;
const START_LIVES = 3;
const EXPLOSION_DURATION = 0.15;                // s
const MAX_SUBSTEP = 1 / 120;                    // s

interface Rect { x: number; y: number; w: number; h: number }
interface Ball extends Rect { vx: number; vy: number }
interface Block extends Rect { color: BlockColor; alive: boolean }
interface Explosion extends Rect { color: BlockColor; elapsed: number }
// paddle: Rect; ball: Ball; blocks: Block[]; explosions: Explosion[]
// score, lives, level (1..5): number; phase: BreakoutPhase
// keys: { left: boolean; right: boolean }
```

Convenciones:

- El estado de la partida vive solo en el motor. React recibe únicamente la puntuación final.
- La pausa tiene una única fuente de verdad: `paused` en `game-player.tsx`.
- Coordenadas del mundo lógico con el origen arriba a la izquierda, velocidades en px/s y `dt` en segundos.
- Textos visibles en español y en mayúsculas. `SCORE` se mantiene en inglés, como en ASTEROIDES y CAÍDA.

## Plan de implementación

1. **Catálogo.** Aplicar la migración `update_game_bloque_buster` con el MCP de Supabase. Verificar con `execute_sql`. Revisar `get_advisors`. `/juegos/bloque-buster` muestra el Detalle con los textos nuevos (recompilar, por la caché `games`) y el Reproductor sigue en simulación.
2. **Tipos, niveles y motor.** `games/bloque-buster/types.ts`, `levels.ts` y `engine.ts` portando `game.js` y `levels.js`:
   - `initPaddle`, `initBall`, `loadLevel`, `collideAABB` y `update` como funciones de la closure; `update` dividido en subpasos de `MAX_SUBSTEP`.
   - Dibujo vectorial neón de bloques, pala, pelota, explosiones y HUD. Sin spritesheet, sin `Audio`, sin overlays ni selector de nivel.
   - Teclado en `e.code`, ratón con conversión al mundo lógico, HiDPI y `pause/resume/restart/end/destroy` según el contrato.
   - Todavía no se monta en ninguna parte. `npm run build` pasa.
3. **Componente canvas.** `components/games/bloque-buster-canvas.tsx`, copiando el patrón de `asteroides-canvas.tsx`.
4. **Registro.** Entrada `bloque-buster` con su leyenda. El Reproductor de `bloque-buster` pasa a ser el juego real.
5. **Verificación.** `npm run build` y repaso de los criterios en `npm run dev` con Playwright (consola, 375px, DPR 2, emulación táctil, ratón, guardado y leaderboard).

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de TypeScript ni de lint.
- [ ] La tabla `games` contiene la fila `bloque-buster` con los textos nuevos, y `get_advisors` no devuelve avisos `ERROR`.
- [ ] `/` muestra la tarjeta `BLOQUE BUSTER` con la portada `cover-bricks`, y el chip `ARCADE` la incluye.
- [ ] `/juegos/bloque-buster/jugar` muestra el canvas dentro del CRT con `SCORE`, `NIVEL 1/5` y 3 pelotas de vida dibujados en la franja superior, el muro de bloques en sus colores neón, la pala cian y la pelota blanca con glow.
- [ ] La barra HUD de React muestra `Jugador`, `PAUSA`, `FIN` y `SALIR`, y la leyenda `← → MOVER · RATÓN MOVER · P PAUSA` bajo el CRT.
- [ ] `/juegos/asteroides/jugar` y `/juegos/caida/jugar` siguen mostrando su leyenda y se juegan igual.
- [ ] El nivel 1 tiene 60 bloques (10×6), el 2 tiene 40 (pirámide), el 3 tiene 30 (ajedrez), el 4 tiene 39 y el 5 tiene 39 (marco con cruz).
- [ ] La pelota sale sola al empezar, hacia arriba a la derecha, sin pulsar ninguna tecla.
- [ ] `←` y `→` mantenidas mueven la pala a 400 px/s (cruza el mundo de lado a lado en unos 1,8 s) y la pala no sale de los bordes.
- [ ] Mover el ratón sobre el canvas centra la pala en el cursor, también con el CRT a 375px de ancho.
- [ ] La pelota rebota en las paredes izquierda, derecha y superior, y en la pala siempre con el mismo ángulo.
- [ ] Cada bloque roto suma 10 puntos, desaparece con un destello de su color de unos 150 ms y la pelota invierte su dirección vertical.
- [ ] Al limpiar un nivel, `NIVEL` sube en 1, aparece el muro siguiente, la pelota vuelve sobre la pala y va un 10 % más rápida (velocidades × 1,00, 1,10, 1,21, 1,33 y 1,46), sin perder `SCORE` ni vidas.
- [ ] Si la pelota cae por abajo, se pierde una pelota de vida y la pelota vuelve sobre la pala.
- [ ] Al perder la tercera vida se abre directamente el modal `FIN DEL JUEGO` con la misma puntuación que mostraba el canvas, sin overlays del canvas.
- [ ] Al limpiar el nivel 5 se abre directamente el modal `FIN DEL JUEGO` con la puntuación (2080 si no se perdió nada por el camino: 208 bloques × 10), sin overlays del canvas.
- [ ] `FIN` a mitad de partida detiene el juego y abre el modal con la puntuación actual.
- [ ] `GUARDAR PUNTUACIÓN` pasa por `GUARDANDO…` hasta `¡GUARDADO!`, y la marca aparece en el TOP 10 de `/juegos/bloque-buster` y en la pestaña `BLOQUE BUSTER` de `/salon` sin reiniciar el servidor.
- [ ] Escribir en el campo de iniciales del modal no mueve ni activa nada del juego.
- [ ] `JUGAR DE NUEVO` reinicia la partida con el nivel 1, score 0, 3 vidas, la pala centrada y la pelota sobre ella.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego con `EN PAUSA` sin selector de nivel, y al reanudar la pelota no salta ni la pala se mueve sola, aunque se soltara una flecha durante la pausa. Mover el ratón en pausa no mueve la pala.
- [ ] Cambiar de pestaña durante la partida la deja en `EN PAUSA` al volver, sin que la pelota haya avanzado.
- [ ] Mientras se juega, `←` y `→` no hacen scroll en la página.
- [ ] La pelota no atraviesa la pala ni los bloques en el nivel 5, aunque haya frames largos.
- [ ] Tras `SALIR`, pulsar teclas o mover el ratón en el Detalle no da errores, y al volver a entrar no hay bucles duplicados.
- [ ] En `npm run dev` (StrictMode) la partida corre a velocidad normal, con un solo bucle.
- [ ] Con `devicePixelRatio` 2 el canvas se ve nítido.
- [ ] A 375px de ancho no hay scroll horizontal y el canvas mantiene 4:3.
- [ ] Con emulación táctil el CRT muestra `REQUIERE TECLADO` y el juego no arranca.
- [ ] Los juegos que siguen en simulación no cambian.
- [ ] `/juegos/bloque-buster/jugar` no deja errores ni avisos de hidratación en consola, ni peticiones a sprites o sonidos.

## Decisiones

- **Sí:** motor TypeScript sin React con `create/pause/resume/restart/end/destroy`, como en SPEC 03.
- **No:** iframe con el `game.js` original ni lógica dentro de un `useEffect`.
- **No:** refactor del registro. Ya es genérico (`{ Component, controls }`) desde SPEC 05.
- **Sí:** reutilizar la fila `bloque-buster` sin cambiar el `id` ni el título. Ya describe un rompe-bloques, su portada son ladrillos y no tiene marcas.
- **No:** fila nueva. Habría dos rompe-bloques en el catálogo.
- **No:** renombrar a `arkanoid`. No aporta nada y obligaría a gestionar el 404 del id viejo.
- **Sí:** reescribir `short` y `long` para describir el juego real (5 muros, 3 vidas, +10 % de velocidad por nivel, flechas o ratón), como en SPEC 03 y SPEC 05.
- **Sí:** mundo de 800×600, el mismo de la referencia. Ya es 4:3 y no hace falta recolocar nada.
- **Sí:** HUD en el canvas (`SCORE`, `NIVEL N/5`, vidas como pelotas) y `Jugador` y los botones en React (modo híbrido de SPEC 03). `SCORE` en inglés por coherencia con ASTEROIDES y CAÍDA.
- **No:** contador de bloques restantes en el HUD.
- **Sí:** `gameover` (0 vidas) y `win` (nivel 5 limpio) → modal `FIN DEL JUEGO` y `submitScore`. No hay overlays de fin en el canvas.
- **No:** bucle infinito de niveles tras el 5. La referencia termina ahí.
- **Sí:** la pausa vive en React. Se eliminan `isPaused`, el overlay `PAUSA` y su selector de nivel con el listener `click`.
- **Sí:** teclado (`ArrowLeft`/`ArrowRight` en `e.code`) y ratón como extra (`mousemove` centra la pala), con la leyenda `← → MOVER · RATÓN MOVER · P PAUSA`. El aviso `REQUIERE TECLADO` en táctil no cambia.
- **Sí:** mecánicas fieles a `game.js`: la pelota sale sola, el rebote en la pala no cambia el ángulo, un bloque por frame y velocidades de `levels.js`.
- **No:** saque con `ESPACIO` ni ángulo según el punto de impacto. Se pueden proponer en una spec futura.
- **Sí:** subpasos de física de como máximo 1/120 s. No cambian las reglas, solo evitan que la pelota atraviese la pala o los bloques cuando el frame dura hasta 50 ms en el nivel 5.
- **Sí:** redibujo neón vectorial (bloques, pala, pelota y destello de explosión). Es coherente con ASTEROIDES y CAÍDA y evita la carga asíncrona y el estado `CARGANDO`.
- **No:** copiar el spritesheet a `public/games/bloque-buster/`.
- **Sí:** recolor con un color por tipo de bloque (`red` `#ff3b3b`, `yellow` `#f5ff00`, `cyan` `#00f5ff`, `magenta` `#ff006e`, `hotpink` `#ff4fa0`, `green` `#00ff88`, `gray` `#8a8fa8`), pala en cian (el color del juego) y pelota blanca con glow cian.
- **No:** limitarse a los 4 tokens. Los 7 colores de bloque de `levels.js` dejarían filas iguales.
- **No:** sonido. Queda para una spec futura de sonido común a todos los juegos.
- **Sí:** `game.js` y `levels.js` son la fuente de verdad, por encima del README y el CLAUDE.md de la referencia (pala de 81 px, niveles 1-indexed, campo `speed`).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| StrictMode duplica el bucle o los listeners. | Motor creado en `useEffect` y `destroy()` en la limpieza. |
| Los callbacks de React recrean el motor. | Callbacks en refs; el efecto de creación solo depende del montaje. |
| Salto de `dt` al reanudar. | `startLoop()` resetea `lastTime` y `dt` se limita a 50 ms. |
| `onGameOver` se notifica dos veces (`end()` justo tras perder o ganar). | Bandera `gameOverNotified` por partida, reseteada en `restart()`. `gameover` y `win` pasan por la misma `enterGameOver()`. |
| `submitScore` devuelve `JUEGO NO ENCONTRADO`. | La fila `bloque-buster` ya existe. La migración solo actualiza textos. |
| Los textos nuevos no aparecen por la caché `games`. | Recompilar tras la migración (aceptado en SPEC 04). |
| Las fuentes de `next/font` no se pueden usar en `ctx.font`. | `getComputedStyle(canvas).fontFamily` con `monospace` como alternativa. |
| La pelota atraviesa la pala o un bloque en un frame largo (en el nivel 5, `vy` ≈ 438 px/s recorre 22 px en 50 ms). | Subpasos de como máximo 1/120 s (unos 3,7 px por subpaso). |
| Al invertir solo `vy` en los bloques, la pelota puede quedarse rebotando dentro de un hueco o romper dos bloques seguidos de lado. | Es el comportamiento de `game.js`. Se acepta; un bloque por subpaso. |
| El ángulo fijo de la pala puede dejar la pelota en una trayectoria repetitiva. | Es el diseño de la referencia. Se acepta; el ángulo variable queda para una spec futura. |
| Una flecha queda "mantenida" si se suelta durante la pausa o fuera de la ventana, y la pala se mueve sola al reanudar. | `clearInput()` en `pause`, `resume`, `restart`, `destroy` y al terminar. |
| El ratón mueve la pala con el juego en pausa (en la referencia lo hace). | El handler de `mousemove` sale si el motor está en pausa, destruido o fuera de `playing`. |
| El escalado CSS del canvas hace que el ratón apunte mal. | Conversión con `getBoundingClientRect` y `WORLD_W / rect.width`, verificada a 375px. |

## Qué **no** entra en esta spec

- Controles táctiles en pantalla.
- Sonido y música.
- Spritesheet pixel-art y sus explosiones de 4 frames.
- Selector de nivel en pausa.
- Saque manual, ángulo de rebote variable, power-ups, bloques de varios golpes y niveles más allá del 5.
- Calcular `best` y `plays` desde `scores`.
- Rediseñar la portada `cover-bricks`.
- Tests automatizados (todavía no hay test runner).

Cada uno de estos, si llega, irá en su propia spec.
