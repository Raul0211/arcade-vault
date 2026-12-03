# Contrato de integración de un juego jugable

Es la referencia técnica del patrón que dejaron SPEC 03 y SPEC 04. Antes de escribir la spec, comprueba con `Read` que estas rutas y firmas siguen así; si algo cambió, manda el código.

## Flujo completo

```
/juegos/<id>/jugar  →  components/game-player.tsx
                         const Playable = PLAYABLE_GAMES[game.id]
                         ├─ sin entrada → simulación de SPEC 01
                         └─ con entrada → <Component paused endRequested runId onGameOver onPauseRequest/>
                                            components/games/<id>-canvas.tsx
                                              └─ create<Name>Engine(canvas, callbacks)  (games/<id>/engine.ts)
                         onGameOver(score) → modal FIN DEL JUEGO → submitScore()  (app/actions/scores.ts)
                                                                     → insert en scores + updateTag("scores:<id>")
/juegos/<id>  → getGame (lib/data/games.ts) + getLeaderboard(id, 10) (lib/data/scores.ts)
/salon        → getGames + leaderboard por juego
```

## 1. Registro — `games/registry.ts`

```ts
export interface GameCanvasProps {
  paused: boolean;
  endRequested: boolean;   // true al pulsar FIN → engine.end()
  runId: number;           // cambia en JUGAR DE NUEVO → engine.restart()
  onGameOver(finalScore: number): void;
  onPauseRequest(): void;
}
export const PLAYABLE_GAMES: Partial<Record<string, ComponentType<GameCanvasProps>>> = {
  asteroides: AsteroidesCanvas,
};
```

**Formato antiguo**: la leyenda está fija en `components/game-player.tsx` (`{Playable && (<p …>← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA</p>)}`) y se mostraría igual en cualquier juego.

**Formato objetivo**, que el primer juego nuevo introduce como paso 1:

```ts
export interface PlayableGame {
  Component: ComponentType<GameCanvasProps>;
  /** Leyenda bajo el CRT, p. ej. "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA". */
  controls: string;
}
export const PLAYABLE_GAMES: Partial<Record<string, PlayableGame>> = {
  asteroides: { Component: AsteroidesCanvas, controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA" },
};
```

En `game-player.tsx`, `const playable = PLAYABLE_GAMES[game.id]`, se renderiza `<playable.Component …/>` y la leyenda pasa a ser `{playable.controls}`.

## 2. Reproductor — `components/game-player.tsx`

**Ya es genérico y no hay que tocarlo** (salvo la leyenda):

- Estados `paused`, `over`, `endRequested`, `runId` y `finalScore`. `shownScore = Playable ? finalScore : run.score`.
- `onGameOver(score)` hace `setFinalScore` y `setOver(true)`. `onPauseRequest` alterna `paused` salvo si `over`. `FIN` pone `endRequested`. `JUGAR DE NUEVO` resetea y hace `runId + 1`.
- Con un juego real, el HUD de React muestra solo `Jugador`. El botón PAUSA hace `blur()` para que Space no lo vuelva a pulsar.
- Modal: `SaveState = "idle" | "saving" | "saved" | "error"`. Los textos son `GUARDAR PUNTUACIÓN`, `GUARDANDO…`, `¡GUARDADO!`, `REINTENTAR` y `▸ ERROR AL GUARDAR_`. Llama a `submitScore({ gameId: game.id, playerName, score: shownScore })`. Hay un `savingRef` para evitar el doble clic.

## 3. Motor — patrón de `games/asteroides/engine.ts`

Firma: `createAsteroidsEngine(canvas, callbacks): AsteroidsEngine`. Exporta `WORLD_W`/`WORLD_H` y deja todo lo demás privado al módulo. El motor arranca al crearse.

Piezas que hay que **copiar tal cual**, adaptando solo los nombres:

- **Contexto 2D**: `canvas.getContext("2d")` y `throw new Error("Canvas 2D no disponible")` si es `null`.
- **Fuente del HUD**: `getComputedStyle(canvas).fontFamily`, y luego `hudFamily = "${resolved}, monospace"`. Funciona porque el `<canvas>` lleva la clase `mono`.
- **HiDPI**: `syncResolution()` al principio de cada `draw()`. Si cambia `devicePixelRatio`: `canvas.width = round(W*dpr)`, `canvas.height = round(H*dpr)` y `ctx.setTransform(dpr,0,0,dpr,0,0)`.
- **Input**:
  - `isEditableTarget(target)` ignora INPUT, TEXTAREA y SELECT.
  - `GAME_KEYS` (Set de `e.code` que llevan `preventDefault`) y `PAUSE_KEYS = {KeyP, Escape}`.
  - En `keydown`: primero el filtro editable. Luego, si es una tecla de pausa, `!e.repeat` y la fase no es `gameover`, se llama a `callbacks.onPauseRequest()` y se sale. Si está en pausa o en `gameover`, se ignora. Si no, `preventDefault` para `GAME_KEYS` y se actualizan `keys`/`justPressed`.
  - `clearInput()` se llama en `pause`, `resume`, `restart`, `destroy` y al entrar en `gameover`.
  - Listeners en `window`.
- **Bucle**:

  ```ts
  function loop(ts) { rafId = null; if (destroyed || paused) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts; update(dt); draw(); rafId = requestAnimationFrame(loop); }
  function startLoop() { if (destroyed || paused || rafId !== null) return; lastTime = null; rafId = requestAnimationFrame(loop); }
  function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
  ```

- **Fin único**: `enterGameOver()` pone la fase `gameover`, llama a `clearInput()` y, si `!gameOverNotified`, pone la bandera y llama a `callbacks.onGameOver(score)`. `initGame()` resetea la bandera.
- **API**:
  - `pause()`: `paused = true`, `stopLoop()`, `clearInput()`.
  - `resume()`: `paused = false`, `clearInput()`, `startLoop()`.
  - `restart()`: `clearInput()`, `initGame()`, `lastTime = null`, `draw()`, `startLoop()`.
  - `end()`: `enterGameOver()` y `draw()`.
  - `destroy()`: `destroyed = true`, `stopLoop()`, quitar los listeners y `clearInput()`.
  - Todos salen al principio si ya está `destroyed`.
- **Dibujo**: el fondo es `#000` con `fillRect`, y las entidades tienen `draw(ctx)`. El glow se hace con `ctx.shadowBlur = GLOW` y `shadowColor` dentro de `save()`/`restore()`.
- **Colores** (tokens de `app/globals.css`): `--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green #00ff88`, `--ink #e6e9ff`. El HUD va en `#ffffff`.

## 4. Componente — patrón de `components/games/asteroides-canvas.tsx`

Copiar la estructura y cambiar solo el motor, los tipos y el `aria-label`:

- `"use client"`. `TOUCH_QUERY = "(hover: none) and (pointer: coarse)"`. `useTouchOnly()` con `useSyncExternalStore(subscribe, isTouchOnly, () => false)`.
- Refs: `canvasRef`, `engineRef`, `onGameOverRef`/`onPauseRequestRef` (actualizados en `useLayoutEffect` sin dependencias), `pausedRef` y `lastRunIdRef`.
- Efectos:
  1. `[touchOnly]`: si hay canvas y no es táctil, crea el motor con callbacks que leen las refs. La limpieza llama a `destroy()`.
  2. `[paused]`: `pausedRef = paused` y luego `pause()` o `resume()`.
  3. `[endRequested]`: si es true, `end()`.
  4. `[runId]`: si cambió, `restart()` y resincroniza `pausedRef` (con el `eslint-disable` de `exhaustive-deps` ya justificado).
  5. Montaje: `visibilitychange` (`hidden`) y `blur` llaman a `requestPause()`, protegido con `pausedRef` y `engineRef`, que adelanta `pausedRef = true`.
- JSX:

  ```tsx
  <canvas ref={canvasRef} className="mono absolute inset-0 block h-full w-full" aria-label="Partida de <TÍTULO>" />
  {touchOnly && (<div className="crt-content z-5"><div className="pixel neon-yellow text-[16px]">REQUIERE TECLADO</div></div>)}
  ```

- El canvas llena el `.crt-screen` (4:3) por CSS, así que **el mundo lógico tiene que ser 4:3** o se deforma.

## 5. Datos — Supabase (SPEC 04)

- **No hay carpeta `supabase/migrations`**: las migraciones se aplican con el MCP (`apply_migration`) y el SQL queda documentado en la spec.
- Tabla `games`: `id text pk`, `title`, `short`, `long`, `cat` con `check in ('ARCADE','PUZZLE','SHOOTER','VERSUS')`, `cover` con `check like 'cover-%'`, `color` con `check in ('cyan','magenta','yellow','green')`, `best int`, `plays text`, `sort_order int not null` y `created_at`.
- Tabla `scores`: `game_id` con FK a `games(id) on delete cascade` (**sin** `on update cascade`), `player_name` con `check ~ '^[A-Z0-9_ÁÉÍÓÚÑ ]{1,10}$'` y `score` entre 0 y 10.000.000.
- Vista `leaderboard` (`security_invoker = true`): mejor marca por jugador y juego, con `rank`.
- `lib/data/games.ts`: `getGames()` y `getGame(id)` con `"use cache"` + `cacheTag("games")`. **Una fila nueva o modificada no se ve hasta recompilar**, porque `generateStaticParams` en `/juegos/[id]` y `/juegos/[id]/jugar` lee de aquí.
- `lib/data/scores.ts`: `getLeaderboard(gameId, limit)` con `cacheTag("scores:<id>")`.
- `app/actions/scores.ts`: `submitScore` valida el score, normaliza el nombre con `toScorePlayerName` (de `lib/session.ts`) y **comprueba `getGame(gameId)`**; si no hay fila, devuelve `JUEGO NO ENCONTRADO`. Inserta con `lib/supabase/server` y luego llama a `updateTag("scores:<id>")`.
- `lib/supabase/database.types.ts`: no se regenera al añadir filas, solo si cambia el esquema.
- Tipos de la app en `lib/games.ts`: `Game`, `GameCategory`, `GameColor` y `CATS`.

## 6. Portadas — `app/globals.css`

- La base `.cover-bg { position:absolute; inset:0 }` se combina con `game.cover` en `components/game-card.tsx` y `app/juegos/[id]/page.tsx`.
- Las portadas existentes son `cover-bricks`, `cover-tetro`, `cover-snake`, `cover-glot`, `cover-invaders`, `cover-rocas`, `cover-rana` y `cover-duelo`. Son CSS puro: fondo con gradiente, arte con `::after` (y a veces `::before`) a base de gradientes en capas, colores `var(--cyan|--magenta|--yellow|--green|--ink)` y glow con `drop-shadow`.
- Una portada nueva sigue ese patrón y se diseña con `/frontend-design` (obligatorio por `CLAUDE.md`).

## 7. Next.js

`AGENTS.md`: Next 16 tiene cambios incompatibles. Antes de tocar APIs de Next (caché, `generateStaticParams`, Server Actions), consulta `node_modules/next/dist/docs/01-app/`.
