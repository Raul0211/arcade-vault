# SPEC 03 — Primer juego real: ASTEROIDES

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-02
> **Objetivo:** Portar el Asteroids de `references/started-games/02-asteroids/` a un motor TypeScript en canvas que sustituya a la simulación del Reproductor para el juego renombrado `ASTEROIDES`, guardando la puntuación final con el modal existente.

## Por qué existe esta spec

Hasta ahora el Reproductor (`components/game-player.tsx`) es una simulación: la puntuación sube sola y ningún juego es jugable.
ASTEROIDES es el primer juego real y deja la estructura que usarán los siguientes (`03-tetris` y `04-arkanoid` en `references/started-games/`).

Al revisar la referencia aparecieron varias cosas que condicionan el trabajo:

- **`game.js` no se puede usar tal cual en React.** Usa variables globales, `document.getElementById("canvas")`, listeners en `window` que nunca se eliminan y un `requestAnimationFrame` que nunca se cancela. Si se monta así, al salir de la ruta el bucle y los listeners siguen vivos, y en StrictMode (doble montaje en desarrollo) habría dos bucles a la vez.
- **La documentación de la referencia está desactualizada.** Su `CLAUDE.md` habla de 420 líneas y 4 clases, pero `game.js` tiene 510 líneas e incluye una quinta clase, `PowerUp` (disparo triple `3x` durante 5 s), que el README tampoco menciona. Esta spec toma `game.js` como fuente de verdad.
- **El catálogo ya tenía un hueco para este juego.** La entrada `rocas` / `ROCAS` (SHOOTER, `cover-rocas`) describe un Asteroids, pero menciona OVNIs, que el juego real no tiene. Se renombra a `asteroides` y se reescriben sus textos.

## Alcance

**Entra:**

- **Renombrado en el catálogo** (`lib/games.ts`): la entrada `rocas` pasa a:
  - `id: "asteroides"` y `title: "ASTEROIDES"`.
  - `short` y `long` reescritos según el juego real: nave vectorial, asteroides que se parten en tres tamaños, power-up de disparo triple y sin OVNIs.
  - Se mantienen `cover: "cover-rocas"`, `cat: "SHOOTER"`, `color: "yellow"`, `best` y `plays`.
- **Motor del juego** (`games/asteroides/engine.ts`), portado de `game.js` a TypeScript:
  - Sin React y sin globales: todo el estado vive dentro de la instancia que crea `createAsteroidsEngine()`.
  - Mantiene la misma física, las mismas constantes y las mismas reglas: tamaños 1–3 con `RADII`, `SPEEDS` y `POINTS`, wrap toroidal, 3 vidas, 3 s de invencibilidad con parpadeo, reaparición a los 2 s, `3 + nivel` asteroides por nivel, `dt` limitado a 50 ms y el power-up `3x` (15 % de probabilidad, garantizado a las 5 destrucciones, uno por nivel, 12 s de vida, 5 s de efecto).
  - Mundo lógico fijo de 800×600.
  - Conserva el HUD dibujado en el canvas (`SCORE`, `NIVEL`, iconos de vidas y el contador `3x`).
  - Elimina el overlay `GAME OVER` y el `ESPACIO PARA REINICIAR`. El game over lo gestiona el modal React.
  - Registra los listeners de teclado y el bucle `requestAnimationFrame` al arrancar, y los elimina y cancela en `destroy()`.
- **Recolor neón** dentro del motor, con los colores del tema:
  - Nave en cian `#00f5ff`. La llama del propulsor sigue en naranja.
  - Asteroides en amarillo `#f5ff00`, el color del juego.
  - Power-up `3x` en magenta `#ff006e`.
  - Balas en blanco y partículas en amarillo, con fundido.
  - HUD en blanco, con el contador `3x` en magenta.
  - Glow suave con `shadowBlur`.
- **Escalado del canvas:** la resolución lógica es 800×600 y el canvas ocupa todo el `.crt-screen` (que ya es 4:3).
  - El buffer interno se multiplica por `devicePixelRatio` para que el canvas se vea nítido en pantallas HiDPI.
  - La física no cambia con el tamaño de pantalla.
- **Componente cliente** `components/games/asteroides-canvas.tsx`, que:
  - Crea el motor en un `useEffect` y lo destruye en la limpieza (compatible con el doble montaje de StrictMode).
  - Traduce las props `paused`, `endRequested` y `runId` a llamadas del motor.
- **Registro de juegos jugables** (`games/registry.ts`): relaciona cada `id` con su componente canvas. Solo contiene `asteroides`.
- **Integración en el Reproductor** (`components/game-player.tsx`), solo cuando el id tiene motor en el registro:
  - La barra HUD muestra únicamente `Jugador` y los botones `PAUSA`/`REANUDAR`, `FIN` y `SALIR`. Se ocultan `Puntuación`, `Vidas` y `Nivel` de React porque ya están en el canvas.
  - En el CRT se renderiza el canvas en lugar de la arena animada en CSS.
  - `PAUSA`/`REANUDAR` pausan y reanudan el motor real y muestran el overlay `EN PAUSA` existente.
  - Las teclas `P` y `Escape` alternan la pausa igual que el botón.
  - La partida se pausa sola si la pestaña se oculta (`visibilitychange`) o la ventana pierde el foco (`blur`).
  - Cuando se pierde la última vida se abre directamente el modal `FIN DEL JUEGO` con la puntuación final del motor.
  - `FIN` a mitad de partida detiene el motor y abre el mismo modal con la puntuación actual, que también se puede guardar.
  - `GUARDAR PUNTUACIÓN` usa el `saveScore` existente con `game: "asteroides"`.
  - `JUGAR DE NUEVO` reinicia el motor: puntuación 0, 3 vidas, nivel 1 y asteroides nuevos.
  - Leyenda de controles bajo el CRT: `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`.
- **Teclado:**
  - Mientras se juega, las flechas y `Space` llaman a `preventDefault()` para que la página no haga scroll.
  - El motor ignora los eventos cuyo destino es un `input`, `textarea` o `select`, para que escribir las iniciales en el modal no mueva la nave.
- **Aviso táctil:** en dispositivos sin teclado (`matchMedia("(hover: none) and (pointer: coarse)")`, evaluado tras montar) el CRT muestra `REQUIERE TECLADO` encima del canvas y el motor no arranca.
- **Resto de juegos:** los otros 7 juegos siguen con la simulación actual de SPEC 01, sin cambios.

**Fuera de alcance (para futuras specs):**

- Controles táctiles en pantalla para móvil.
- Portar Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`). Reutilizarán el registro, pero cada uno irá en su propia spec.
- OVNIs, hiperespacio, sonido y música.
- Guardar puntuaciones en Supabase o leaderboards reales. Se sigue usando `av_scores` en localStorage.
- Redirección de `/juegos/rocas` a `/juegos/asteroides`, o migración de las entradas `rocas` ya guardadas en `av_scores`.
- Renombrar la clase `cover-rocas` o rediseñar la portada.
- Mejor puntuación real en la tarjeta o en el Detalle. `best` sigue siendo un dato mock.
- Créditos o monedas que se consuman al jugar.
- Tests automatizados (todavía no hay test runner).

## Modelo de datos

La única estructura de datos de la app que cambia es la entrada del catálogo:

```ts
// lib/games.ts — la entrada "rocas" pasa a:
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "...",          // reescrito según el juego real
  long: "...",           // reescrito: tamaños, partición, power-up 3x, sin OVNIs
  cat: "SHOOTER",
  cover: "cover-rocas",  // se mantiene
  color: "yellow",
  best: 41200,
  plays: "15.6K",
}
```

Contrato del motor (sin React):

```ts
// games/asteroides/types.ts
export type AsteroidsPhase = "playing" | "dead" | "gameover";

export interface AsteroidsCallbacks {
  /** Se llama una sola vez por partida: al perder la última vida o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. React decide y llama a pause()/resume(). */
  onPauseRequest(): void;
}

export interface AsteroidsEngine {
  pause(): void;      // congela update() y deja de leer input de juego; el último frame queda visible
  resume(): void;     // reanuda sin un salto de dt (se reinicia lastTime)
  restart(): void;    // nueva partida: score 0, lives 3, level 1, 4 asteroides grandes
  end(): void;        // termina la partida ya y llama a onGameOver(score) si no se había llamado
  destroy(): void;    // cancela el rAF y quita todos los listeners; la instancia no se reutiliza
}

// games/asteroides/engine.ts
export const WORLD_W = 800;
export const WORLD_H = 600;
export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsEngine; // arranca el bucle al crearse
```

Registro y props comunes de un juego jugable:

```ts
// games/registry.ts
import type { ComponentType } from "react";

export interface GameCanvasProps {
  paused: boolean;
  /** Pasa a true cuando el jugador pulsa FIN; el componente llama a engine.end(). */
  endRequested: boolean;
  /** Cambia en cada JUGAR DE NUEVO; el componente llama a engine.restart(). */
  runId: number;
  onGameOver(finalScore: number): void;
  onPauseRequest(): void;
}

export const PLAYABLE_GAMES: Partial<Record<string, ComponentType<GameCanvasProps>>>;
// { asteroides: AsteroidesCanvas }
```

Convenciones:

- El estado de la partida (score, vidas, nivel, entidades) vive solo dentro del motor. React no lo replica: únicamente recibe la puntuación final en `onGameOver`.
- La pausa tiene una única fuente de verdad: el estado `paused` de `game-player.tsx`. El motor no se pausa a sí mismo; pide la pausa con `onPauseRequest`.
- Las coordenadas son del mundo lógico 800×600, con el origen arriba a la izquierda. Las velocidades van en px/s y `dt` en segundos, igual que en `game.js`.
- Los textos visibles van en español y en mayúsculas. El HUD del canvas mantiene `SCORE` y `NIVEL` como en la referencia.
- `av_scores` mantiene el formato de SPEC 01. Las nuevas entradas usan `game: "asteroides"`.

## Plan de implementación

1. **Renombrado en el catálogo.** Cambiar la entrada `rocas` de `lib/games.ts` según el modelo de datos.
   - `npm run build` pasa.
   - `/juegos/asteroides` muestra el Detalle, `/juegos/rocas` da el 404 retro y el Reproductor de `asteroides` sigue siendo la simulación.
2. **Tipos y motor.** Crear `games/asteroides/types.ts` y `games/asteroides/engine.ts` portando `game.js`:
   - Las clases `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle` reciben el `ctx` en `draw(ctx)` en lugar de usar un global.
   - El input (`keys`/`justPressed`) es estado de la instancia. Los listeners se registran en `window` y se eliminan en `destroy()`.
   - Aplicar el recolor neón y la escala por `devicePixelRatio` (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`).
   - Quitar el overlay de game over y el reinicio con Space. Llamar a `onGameOver` al entrar en `gameover`.
   - Implementar `pause/resume/restart/end/destroy` según el contrato.
   - El motor todavía no se monta en ninguna parte. `npm run build` pasa.
3. **Componente canvas.** Crear `components/games/asteroides-canvas.tsx` (`"use client"`) con `GameCanvasProps`:
   - Crea el motor en `useEffect` y lo destruye en la limpieza.
   - Sincroniza `paused`, `endRequested` y `runId` con efectos.
   - Guarda los callbacks en refs para no recrear el motor cuando cambian.
   - Escucha `visibilitychange` y `blur` y llama a `onPauseRequest`.
   - El `<canvas>` ocupa el 100 % del `.crt-screen`.
4. **Registro.** Crear `games/registry.ts` con `GameCanvasProps` y `PLAYABLE_GAMES = { asteroides: AsteroidesCanvas }`.
5. **Integración en el Reproductor.** Modificar `components/game-player.tsx`:
   - `const Playable = PLAYABLE_GAMES[game.id]`. Si no existe, el componente se comporta exactamente como hoy.
   - Si existe:
     - Ocultar las stats Puntuación, Vidas y Nivel.
     - No arrancar el intervalo de la simulación.
     - Renderizar `<Playable>` dentro del `.crt-screen` en lugar de `.game-arena`.
     - Añadir los estados `endRequested`, `runId` y `finalScore`.
     - `onGameOver` guarda `finalScore` y abre el modal. El modal y `saveScore` usan `finalScore`.
     - `FIN` pone `endRequested = true`.
     - `JUGAR DE NUEVO` incrementa `runId` y resetea `paused`, `endRequested`, `saved` y `finalScore`.
     - `onPauseRequest` alterna `paused`, salvo si el modal está abierto.
     - Añadir la leyenda de controles bajo el CRT.
6. **Aviso táctil.** En el componente canvas, tras montar, evaluar la media query.
   - Si coincide, no crear el motor y mostrar `REQUIERE TECLADO` con la clase `.crt-content` y el estilo `neon-yellow`.
7. **Verificación.** `npm run build`, y repasar en `npm run dev` todos los criterios de aceptación (Playwright para la consola, el redimensionado a 375px y la emulación táctil).

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de TypeScript ni de lint.
- [ ] `lib/games.ts` ya no contiene el id `rocas`. `/juegos/rocas` y `/juegos/rocas/jugar` muestran el 404 retro.
- [ ] `/` muestra la tarjeta `ASTEROIDES` con la portada `cover-rocas`. Al pulsar el chip `SHOOTER` solo quedan `INVASORES` y `ASTEROIDES`.
- [ ] `/juegos/asteroides` muestra el Detalle con los textos nuevos, que no mencionan OVNIs.
- [ ] `/juegos/asteroides/jugar` muestra el canvas dentro del CRT, con nave cian, asteroides amarillos y el HUD `SCORE` / `NIVEL` / vidas dibujado en el canvas.
- [ ] La barra HUD de React muestra `Jugador`, `PAUSA`, `FIN` y `SALIR`, pero no muestra Puntuación, Vidas ni Nivel.
- [ ] `←` y `→` rotan, `↑` propulsa con llama y `Space` dispara. La nave y los asteroides atraviesan los bordes de forma toroidal.
- [ ] Destruir un asteroide grande suma 20, uno mediano 50 y uno pequeño 100. Los grandes y medianos se parten en dos.
- [ ] Tras 5 destrucciones como máximo aparece el power-up magenta `3x`. Al recogerlo se dispara en abanico de 3 durante 5 s y el HUD muestra la cuenta atrás.
- [ ] Al vaciar el campo de asteroides se pasa al nivel 2 con 5 asteroides grandes.
- [ ] Al chocar se pierde una vida, la nave reaparece a los 2 s en el centro y parpadea durante 3 s sin poder morir.
- [ ] Al perder la tercera vida se abre directamente el modal `FIN DEL JUEGO`, con la misma puntuación que mostraba el canvas, y no aparece el texto `ESPACIO PARA REINICIAR`.
- [ ] `FIN` a mitad de partida detiene el juego y abre el modal con la puntuación actual.
- [ ] `GUARDAR PUNTUACIÓN` añade a `av_scores` una entrada `{ game: "asteroides", score: <final>, ... }`. Con sesión iniciada, `/salon` en la pestaña `ASTEROIDES` muestra esa marca en `TU MEJOR MARCA EN ASTEROIDES`.
- [ ] Escribir en el campo de iniciales del modal (incluidos espacios y letras) no mueve la nave ni dispara.
- [ ] `JUGAR DE NUEVO` reinicia la partida con score 0, 3 vidas, nivel 1 y asteroides nuevos.
- [ ] `PAUSA` congela el juego y muestra `EN PAUSA`, y `REANUDAR` lo continúa sin que los objetos den un salto. `P` y `Escape` hacen lo mismo.
- [ ] Cambiar de pestaña durante la partida la deja en `EN PAUSA` al volver.
- [ ] Mientras se juega, las flechas y `Space` no hacen scroll en la página.
- [ ] Tras pulsar `SALIR`, pulsar `Space` o las flechas en el Detalle no produce errores en consola, y al volver a entrar se juega a velocidad normal: no hay bucles duplicados.
- [ ] En `npm run dev` (StrictMode) la partida corre a velocidad normal, con un solo bucle.
- [ ] Con `devicePixelRatio` 2 el trazo del canvas se ve nítido, sin pixelado.
- [ ] A 375px de ancho no hay scroll horizontal y el canvas se escala dentro del CRT manteniendo 4:3.
- [ ] Con emulación táctil (`hover: none`, `pointer: coarse`) el CRT muestra `REQUIERE TECLADO` y el juego no arranca.
- [ ] `/juegos/bloque-buster/jugar` y el resto de juegos siguen con la simulación de SPEC 01 sin cambios.
- [ ] `/juegos/asteroides/jugar` no deja errores ni avisos de hidratación en la consola del navegador.

## Decisiones

- **Sí:** renombrar `rocas` a `asteroides` (id, título y textos), manteniendo la portada, la categoría y el color. La entrada ya describía este juego.
- **No:** una entrada nueva aparte. Habría dos juegos de asteroides en el catálogo.
- **No:** renombrar la clase `cover-rocas`. Es un nombre interno de CSS y cambiarlo no aporta nada.
- **Sí:** el criterio de SPEC 01 "chip `SHOOTER` → `INVASORES` y `ROCAS`" pasa a ser `INVASORES` y `ASTEROIDES`. SPEC 01 no se edita, porque esta spec lo sustituye.
- **Sí:** la semilla del TOP 10 del Detalle (`id.length * 31 + 3`) cambia con el nuevo id, y el leaderboard mock de este juego mostrará otros datos. Se acepta.
- **Sí:** portar el motor a un módulo TypeScript sin React, con `create/pause/resume/restart/end/destroy`. Se puede limpiar al desmontar y es el patrón para Tetris y Arkanoid.
- **No:** un iframe con `game.js` en `public/`. Exige `postMessage`, queda fuera de los tipos y no se integra con el HUD.
- **No:** pegar la lógica dentro de un `useEffect`. El componente quedaría enorme y no sería reutilizable.
- **Sí:** modo híbrido. El canvas conserva su HUD (score, nivel, vidas, `3x`) y React conserva `Jugador` y los botones `PAUSA`/`FIN`/`SALIR`.
- **No:** duplicar score, vidas y nivel en la barra de React.
- **No:** ocultar la barra de React. Se perderían los botones clicables.
- **Sí:** al perder la última vida se abre directamente el modal React. Hay un solo camino de fin de partida y así se puede guardar la puntuación.
- **No:** el overlay `GAME OVER` del canvas con `ESPACIO PARA REINICIAR`. Competiría con el modal.
- **Sí:** `FIN` termina la partida y permite guardar la puntuación actual. `P` y `Escape` pausan, y la partida se pausa sola al perder el foco.
- **No:** pedir confirmación al pulsar `FIN`.
- **Sí:** la pausa vive en React (`paused`) y el motor solo la pide con `onPauseRequest`. Así hay una única fuente de verdad para el overlay y el botón.
- **Sí:** recolor neón con los colores del tema, manteniendo la geometría vectorial original.
- **No:** el blanco y negro original. Desentona con Arcade Vault.
- **Sí:** mundo lógico fijo de 800×600, escalado por CSS y con `devicePixelRatio`. La dificultad es igual en cualquier pantalla.
- **No:** adaptar el mundo al tamaño del contenedor. La dificultad cambiaría con la pantalla.
- **Sí:** carpeta `games/` en la raíz (`games/asteroides/`, `games/registry.ts`) y `components/games/`.
- **No:** `lib/games/`. Chocaría con el `lib/games.ts` existente.
- **Sí:** un registro `PLAYABLE_GAMES` para decidir entre juego real y simulación. Los 7 juegos restantes siguen igual.
- **No:** ocultar los juegos que no tienen motor ni poner `PRÓXIMAMENTE`.
- **Sí:** solo teclado, con el aviso `REQUIERE TECLADO` en dispositivos táctiles.
- **No:** controles táctiles en esta spec. Amplían el alcance y van en su propia spec.
- **Sí:** `/juegos/rocas` da 404 y las entradas `rocas` de `av_scores` se ignoran. Son datos mock de un MVP.
- **No:** redirección ni migración de localStorage.
- **Sí:** `game.js` es la fuente de verdad, por encima de su `CLAUDE.md` y su README, que están desactualizados (420 líneas y sin `PowerUp`).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| En desarrollo, StrictMode monta, desmonta y vuelve a montar, y quedarían dos bucles o listeners duplicados. | El motor se crea en `useEffect` y la limpieza llama a `destroy()`, que cancela el rAF y quita todos los listeners. Hay un criterio de aceptación específico. |
| `preventDefault` en `Space` o las flechas bloquea la escritura en el modal o el scroll fuera del juego. | Solo se previene mientras la fase es `playing` y no está en pausa. Los eventos con destino `input`, `textarea` o `select` se ignoran. Al destruir el motor se quitan los listeners. |
| Los callbacks de React cambian en cada render y recrean el motor, lo que reinicia la partida. | Los callbacks se guardan en refs. El efecto de creación solo depende del montaje. |
| Al reanudar tras una pausa larga, `dt` da un salto. | `resume()` reinicia `lastTime`. Además se mantiene el límite de 50 ms. |
| `onGameOver` se llama dos veces (por ejemplo, `end()` justo después de la muerte), lo que abriría dos veces el modal o daría una puntuación inconsistente. | El motor guarda una bandera por partida y solo notifica una vez. `restart()` la resetea. |
| `Math.random` y `window` en el render del servidor provocan errores de hidratación. | Todo el motor se ejecuta dentro de `useEffect`. El componente solo renderiza un `<canvas>` vacío en el servidor. La media query táctil se evalúa tras montar. |
| El canvas se ve borroso en pantallas HiDPI. | El buffer se escala por `devicePixelRatio` con `setTransform`. Hay un criterio de aceptación específico. |
| Las fuentes de `next/font` tienen nombres generados, y `ctx.font` no puede usar la variable CSS directamente. | El HUD del canvas lee la familia resuelta con `getComputedStyle` sobre el canvas y usa `monospace` como alternativa. |
