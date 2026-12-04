# Plantilla — spec de juego jugable

Es la forma que debe tener `specs/NN-juego-<id>.md`.

- Lo que **no** va entre `<…>` es invariable: lo fijaron SPEC 03 y SPEC 04. Cópialo adaptando solo los nombres.
- Lo que va entre `<…>` sale de la Fase 2. Sustitúyelo siempre: la spec final no puede contener `<` `>` de plantilla.
- Los bloques marcados **[SI REGISTRO ANTIGUO]**, **[SI FILA NUEVA]**, **[SI FILA REUTILIZADA]**, **[SI ASSETS]** y **[SI RATÓN]** se incluyen o se borran enteros.

Convenciones de nombres:

- `<id>`: el slug del catálogo (`tetris`).
- `<Id>Canvas`: el componente (`TetrisCanvas`).
- `<Name>`: el prefijo de tipos del motor, en inglés como en SPEC 03 (`Tetris` → `TetrisEngine`, `createTetrisEngine`).

---

```markdown
# SPEC NN — Juego jugable: <TÍTULO>

> **Estado:** Borrador
> **Depende de:** SPEC 03, SPEC 04
> **Fecha:** <fecha de la sesión>
> **Objetivo:** <Portar el <juego> de `references/started-games/<carpeta>/` | Crear <juego>> a un motor TypeScript en canvas para el juego `<TÍTULO>`, jugable en el Reproductor y con su puntuación guardada en el leaderboard de Supabase.

## Por qué existe esta spec

<Qué juego es y de dónde viene. Hallazgos de la referencia que condicionan el trabajo: globales, HUD en DOM, pausa interna, estados finales extra, assets, documentación desactualizada… Si es un juego desde cero, resume sus reglas.>
<Si la fila se reutiliza: por qué encaja con esa entrada del catálogo.>

## Alcance

**Entra:**

- [SI REGISTRO ANTIGUO] **Registro genérico** (`games/registry.ts`, `components/game-player.tsx`):
  - `PLAYABLE_GAMES` pasa a `Partial<Record<string, PlayableGame>>` con `PlayableGame = { Component: ComponentType<GameCanvasProps>; controls: string }`.
  - La leyenda bajo el CRT se lee de `controls`.
  - `asteroides` migra con su texto actual `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`, sin cambios visibles.
- **Catálogo** (tabla `games`, migración `<add_game_<id> | update_game_<id>>` con `apply_migration`):
  - [SI FILA NUEVA] Fila nueva con `id: "<id>"`, `title: "<TÍTULO>"`, `cat: "<CAT>"`, `cover: "cover-<x>"`, `color: "<color>"`, `sort_order: <n>`, `best` y `plays` mock.
  - [SI FILA REUTILIZADA] La fila `<id-actual>` <se mantiene | pasa a `id: "<id>"`, `title: "<TÍTULO>">`, con `short` y `long` reescritos según el juego real. Se mantienen `cover`, `cat`, `color`, `best`, `plays` y `sort_order`.
- [SI FILA NUEVA] **Portada** `.cover-<x>` en `app/globals.css`, siguiendo el patrón de las portadas existentes (gradiente + `::after` + `drop-shadow` con los tokens del tema), diseñada con /frontend-design.
- **Motor** (`games/<id>/types.ts`, `games/<id>/engine.ts`), <portado de `game.js` | escrito desde cero>:
  - Sin React y sin globales: todo el estado vive en la instancia que crea `create<Name>Engine()`.
  - <Reglas y constantes que se conservan, con sus valores: tamaños, velocidades, puntuación, niveles, vidas…>
  - Mundo lógico fijo de <800×600> (4:3). <Disposición: tablero, panel lateral…>
  - HUD dibujado en el canvas: <`SCORE`, `NIVEL`, …>.
  - Sin overlays de game over, pausa ni reinicio en el canvas: el fin lo gestiona el modal React y la pausa el overlay `EN PAUSA`.
  - <Estados que terminan la partida: `gameover` <y `win`>> llaman a `onGameOver(score)` una sola vez por partida.
  - Bucle `requestAnimationFrame` con `dt` en segundos, limitado a 50 ms. <Los temporizadores de la referencia (p. ej. gravedad) acumulan ese `dt`.>
  - Los listeners de teclado <y ratón> se registran al arrancar, y `destroy()` los elimina y cancela el rAF.
- **Recolor neón:** <entidad → color>, HUD en blanco y glow suave con `shadowBlur`.
- **Escalado:** buffer multiplicado por `devicePixelRatio` con `setTransform`. La física no depende del tamaño de pantalla.
- [SI ASSETS] **Assets** en `public/games/<id>/`. Se cargan con `Promise` antes de arrancar el bucle, y mientras tanto el canvas muestra `CARGANDO`.
- **Componente** `components/games/<id>-canvas.tsx` (`"use client"`) con `GameCanvasProps`, con el mismo patrón que `asteroides-canvas.tsx`:
  - crear y destruir el motor en `useEffect`;
  - callbacks en refs;
  - sincronizar `paused`, `endRequested` y `runId`;
  - pausa automática con `visibilitychange` y `blur`;
  - aviso `REQUIERE TECLADO`.
- **Registro:** entrada `<id>` en `PLAYABLE_GAMES` con la leyenda `<CONTROLES · P PAUSA>`.
- **Teclado:**
  - `P` y `Escape` piden la pausa con `onPauseRequest`.
  - <Teclas de juego> llaman a `preventDefault()` solo mientras se juega.
  - Se ignoran los eventos cuyo destino es un `input`, `textarea` o `select`.
- [SI RATÓN] **Ratón:** <uso>. Las coordenadas se convierten al mundo lógico con `getBoundingClientRect`. Los listeners van en el canvas y se eliminan en `destroy()`. El aviso táctil no cambia.
- **Leaderboard:** sin cambios de código. El modal `FIN DEL JUEGO` guarda con `submitScore({ gameId: "<id>", … })` y el TOP 10 de `/juegos/<id>` y `/salon` muestran las marcas reales.

**Fuera de alcance (para futuras specs):**

- Controles táctiles en pantalla.
- <Sonido y música.>
- <Mecánicas de la referencia que se recortan.>
- Calcular `best` y `plays` desde `scores`.
- [SI FILA REUTILIZADA con cambio de id] Redirección de `/juegos/<id-actual>` y migración de sus marcas en `scores`.
- Tests automatizados (todavía no hay test runner).

## Modelo de datos

[SI FILA NUEVA]
\`\`\`sql
-- Migración: add_game_<id>
insert into public.games (id, title, short, long, cat, cover, color, best, plays, sort_order)
values ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<x>', '<color>', <best>, '<plays>', <n>);
\`\`\`

[SI FILA REUTILIZADA]
\`\`\`sql
-- Migración: update_game_<id>
update public.games set <id = '<id>', title = '<TÍTULO>',> short = '<short>', long = '<long>' where id = '<id-actual>';
\`\`\`
<Si cambia el id: `scores.game_id` tiene FK `on delete cascade` y no tiene `on update cascade`. Indica qué se hace con las marcas existentes del id viejo (borrarlas antes del update o no cambiar el id).>

La fila respeta los `CHECK` de SPEC 04: `cat`, `cover like 'cover-%'` y `color`. `database.types.ts` no se regenera porque el esquema no cambia.

Contrato del motor:

\`\`\`ts
// games/<id>/types.ts
export type <Name>Phase = <"playing" | "gameover" | …>;

export interface <Name>Callbacks {
  /** Se llama una sola vez por partida: <al perder | al ganar> o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. */
  onPauseRequest(): void;
}

export interface <Name>Engine {
  pause(): void;    // congela update() y el input; el último frame queda visible
  resume(): void;   // reanuda sin salto de dt
  restart(): void;  // nueva partida: <estado inicial>
  end(): void;      // termina ya y notifica onGameOver si no se había hecho
  destroy(): void;  // cancela el rAF y quita los listeners
}

// games/<id>/engine.ts
export const WORLD_W = <800>;
export const WORLD_H = <600>;
export function create<Name>Engine(canvas: HTMLCanvasElement, callbacks: <Name>Callbacks): <Name>Engine;
\`\`\`

<Estado interno relevante (entidades y constantes) con sus valores, en un snippet corto.>

Convenciones:

- El estado de la partida vive solo en el motor. React recibe únicamente la puntuación final.
- La pausa tiene una única fuente de verdad: `paused` en `game-player.tsx`.
- Coordenadas del mundo lógico con el origen arriba a la izquierda, velocidades en px/s y `dt` en segundos.
- Textos visibles en español y en mayúsculas.

## Plan de implementación

1. [SI REGISTRO ANTIGUO] **Registro genérico.** Refactor de `games/registry.ts` a `{ Component, controls }` y leyenda leída en `game-player.tsx`. ASTEROIDES se ve y se juega igual. `npm run build` pasa.
2. **Catálogo.** Aplicar la migración con el MCP de Supabase. Verificar con `execute_sql`. Revisar `get_advisors`. `/juegos/<id>` muestra el Detalle (recompilar, por la caché `games`) y el Reproductor sigue en simulación.
3. [SI FILA NUEVA] **Portada.** `.cover-<x>` en `app/globals.css` con /frontend-design. Se ve en la tarjeta y en el Detalle.
4. **Tipos y motor.** `games/<id>/types.ts` y `engine.ts` <portando `game.js`>. Todavía no se monta en ninguna parte. `npm run build` pasa.
5. [SI ASSETS] **Assets.** Copiar a `public/games/<id>/` y añadir la carga asíncrona con `CARGANDO`.
6. **Componente canvas.** `components/games/<id>-canvas.tsx`, copiando el patrón de `asteroides-canvas.tsx`.
7. **Registro.** Entrada `<id>` con su leyenda. El Reproductor de `<id>` pasa a ser el juego real.
8. **Verificación.** `npm run build` y repaso de los criterios en `npm run dev` con Playwright (consola, 375px, DPR 2, emulación táctil, guardado y leaderboard).

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de TypeScript ni de lint.
- [ ] La tabla `games` contiene la fila `<id>` con los textos nuevos, y `get_advisors` no devuelve avisos `ERROR`.
- [ ] `/` muestra la tarjeta `<TÍTULO>` con la portada `cover-<x>`, y el chip `<CAT>` la incluye.
- [ ] `/juegos/<id>/jugar` muestra el canvas dentro del CRT con el HUD <…> dibujado en el canvas y los colores neón <…>.
- [ ] La barra HUD de React muestra `Jugador`, `PAUSA`, `FIN` y `SALIR`, y la leyenda `<CONTROLES>` bajo el CRT.
- [SI REGISTRO ANTIGUO] [ ] `/juegos/asteroides/jugar` sigue mostrando su leyenda actual y se juega igual.
- <Criterios de mecánica con números concretos: puntos por acción, paso de nivel, velocidad, vidas…>
- [ ] Al <perder | ganar> se abre directamente el modal `FIN DEL JUEGO` con la misma puntuación que mostraba el canvas, sin overlays del canvas.
- [ ] `FIN` a mitad de partida detiene el juego y abre el modal con la puntuación actual.
- [ ] `GUARDAR PUNTUACIÓN` pasa por `GUARDANDO…` hasta `¡GUARDADO!`, y la marca aparece en el TOP 10 de `/juegos/<id>` y en la pestaña `<TÍTULO>` de `/salon` sin reiniciar el servidor.
- [ ] Escribir en el campo de iniciales del modal no mueve ni activa nada del juego.
- [ ] `JUGAR DE NUEVO` reinicia la partida con <estado inicial>.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego con `EN PAUSA`, y al reanudar no hay saltos.
- [ ] Cambiar de pestaña durante la partida la deja en `EN PAUSA` al volver.
- [ ] Mientras se juega, <teclas de juego> no hacen scroll en la página.
- [ ] Tras `SALIR`, pulsar teclas en el Detalle no da errores, y al volver a entrar no hay bucles duplicados.
- [ ] En `npm run dev` (StrictMode) la partida corre a velocidad normal, con un solo bucle.
- [ ] Con `devicePixelRatio` 2 el canvas se ve nítido.
- [ ] A 375px de ancho no hay scroll horizontal y el canvas mantiene 4:3.
- [ ] Con emulación táctil el CRT muestra `REQUIERE TECLADO` y el juego no arranca.
- [ ] Los juegos que siguen en simulación no cambian.
- [ ] `/juegos/<id>/jugar` no deja errores ni avisos de hidratación en consola.

## Decisiones

- **Sí:** motor TypeScript sin React con `create/pause/resume/restart/end/destroy`, como en SPEC 03.
- **No:** iframe con el `game.js` original ni lógica dentro de un `useEffect`.
- **Sí:** <fila nueva | reutilizar `<id-actual>`>. <Por qué.>
- **Sí:** mundo <800×600>. <Por qué y disposición.>
- **Sí:** HUD en el canvas y `Jugador` y los botones en React (modo híbrido de SPEC 03).
- **Sí:** <estados finales> → modal `FIN DEL JUEGO` y `submitScore`. No hay overlays de fin en el canvas.
- **Sí:** la pausa vive en React. Se elimina la pausa interna de la referencia.
- <Una línea Sí/No por cada respuesta de la Fase 2: controles, ratón, assets, sonido, mecánicas recortadas, recolor.>
- **Sí:** `game.js` es la fuente de verdad, por encima del README y el CLAUDE.md de la referencia.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| StrictMode duplica el bucle o los listeners. | Motor creado en `useEffect` y `destroy()` en la limpieza. |
| Los callbacks de React recrean el motor. | Callbacks en refs; el efecto de creación solo depende del montaje. |
| Salto de `dt` al reanudar. | `startLoop()` resetea `lastTime` y `dt` se limita a 50 ms. |
| `onGameOver` se notifica dos veces (`end()` justo tras perder). | Bandera `gameOverNotified` por partida, reseteada en `restart()`. |
| `submitScore` devuelve `JUEGO NO ENCONTRADO`. | La fila `<id>` se crea en el paso 2, antes del registro. |
| La fila nueva no aparece por la caché `games`. | Recompilar tras la migración (aceptado en SPEC 04). |
| Las fuentes de `next/font` no se pueden usar en `ctx.font`. | `getComputedStyle(canvas).fontFamily` con `monospace` como alternativa. |
| <Riesgos propios: assets que no cargan, aspecto del tablero, autoplay del sonido…> | <…> |

## Qué **no** entra en esta spec

- <Repetir el "Fuera de alcance".>

Cada uno de estos, si llega, irá en su propia spec.
```

Nota: en la spec real, los bloques de código usan triple backtick normal (aquí van escapados para poder anidarlos).
