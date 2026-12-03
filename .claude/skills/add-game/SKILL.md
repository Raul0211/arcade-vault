---
name: add-game
description: Crea la spec para añadir a Arcade Vault un juego jugable con leaderboard en Supabase, portado desde references/started-games/ o diseñado desde cero, siguiendo el patrón de SPEC 03 (motor canvas) y SPEC 04 (catálogo y puntuaciones). Úsalo antes de escribir código de un juego nuevo; la implementación se hace después con /spec-impl.
disable-model-invocation: true
argument-hint: 'carpeta de references/started-games (p. ej. 03-tetris) o nombre del juego nuevo'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(wc:*), mcp__supabase__execute_sql, mcp__supabase__list_tables
---

# /add-game — Spec de un juego jugable con leaderboard

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No existe references/started-games/"`

Registro actual de juegos jugables:
!`cat games/registry.ts 2>/dev/null || echo "No existe games/registry.ts"`

---

Este skill **no escribe código**. Su trabajo es producir `specs/NN-juego-<id>.md`, una spec lista para `/spec-impl` que añade un juego jugable a la plataforma y lo conecta con el catálogo (`games`) y el leaderboard (`scores`) de Supabase.

Todo lo que ya resolvieron SPEC 03 y SPEC 04 viene **prerrellenado** en `template.md`. Las preguntas se centran solo en lo propio del juego.

Archivos de apoyo (en la carpeta de este skill):

- `template.md`: la forma de la spec de juego, con las partes invariables ya escritas.
- `integration.md`: el contrato de integración real del repo (registro, motor, componente canvas, Reproductor, datos, portadas).
- `porting.md`: el checklist para portar un `game.js` de referencia o definir un juego desde cero.

Responde siempre en el idioma del prompt inicial (en este repo, español).

## Fase 1 — Contexto

1. Lee `CLAUDE.md`, `specs/03-juego-asteroides.md`, `specs/04-leaderboard-y-tabla-juegos.md`, `integration.md` y `porting.md`.
2. Comprueba el **formato del registro** (contexto de la sesión):
   - **Antiguo:** `PLAYABLE_GAMES` es `Partial<Record<string, ComponentType<GameCanvasProps>>>` y la leyenda `← → ROTAR · ↑ PROPULSAR…` está fija en `components/game-player.tsx`. La spec tendrá que incluir el paso 1 del refactor (ver `template.md`).
   - **Genérico:** cada entrada es `{ Component, controls }`. No hace falta el refactor.
3. Resuelve el **origen** a partir de `$ARGUMENTS`:
   - Si coincide (exacto o por nombre: `tetris` → `03-tetris`) con una carpeta de `references/started-games/`, es un **port**.
   - Si no coincide, es un **juego desde cero**. Pide una descripción de una sola frase si no la hay.
   - Si `$ARGUMENTS` está vacío, pregunta qué juego añadir y ofrece las carpetas de referencia que aún no estén en el registro.
   - Si el juego ya está en el registro, avisa y para.
4. **Si es un port**, lee el `index.html` de la referencia y **todos los scripts que carga** (`game.js`, `levels.js`, `assets/*.js`…). `game.js` es la fuente de verdad por encima del README y el CLAUDE.md de la referencia (decisión de SPEC 03). Haz el inventario de `porting.md` (globales, entidades, constantes, input, HUD en DOM, estados finales, assets, sonido, pausa interna, `localStorage`, temas, timers sin límite de `dt`).
5. Lee el **catálogo actual**: `execute_sql` en solo lectura con `select id, title, cat, cover, color, sort_order from public.games order by sort_order;`. Si falla, usa el seed de SPEC 04 y anótalo. **Nunca ejecutes SQL que modifique datos.**

## Fase 2 — Preguntas

Usa `AskUserQuestion` en bloques de 3 a 4 preguntas. Pon primero tu recomendación, marcada con `(Recomendado)`. Cada pregunta tiene que entenderse sola: nombra el juego y lo que encontraste en la referencia. No preguntes lo que ya fija `template.md`.

**Bloque 1 — Catálogo y aspecto**

- **Fila del catálogo.** Pregúntalo siempre, no lo asumas. Opciones:
  - Reutilizar una fila existente cuyo concepto encaje (p. ej. Tetris → `caida`, Arkanoid → `bloque-buster`), renombrándola o no. Si se cambia el `id`, el patrón es el de SPEC 03 (`rocas` → `asteroides`: 404 en el id viejo, sin redirección ni migración de marcas).
  - Crear una fila nueva.
- **Si la fila es nueva:** `id` (slug), `title` (mayúsculas, en español), `cat` (`ARCADE|PUZZLE|SHOOTER|VERSUS`), `color` (`cyan|magenta|yellow|green`), `sort_order` (al final por defecto) y una portada `cover-<algo>` nueva en `app/globals.css`, que se diseñará con `/frontend-design` al implementar. `best` y `plays` siguen siendo mock.
- **Si se reutiliza:** si se reescriben `short` y `long` para describir el juego real (recomendado: sí, como en SPEC 03).
- **Mundo lógico.** El `.crt-screen` es 4:3 y el canvas lo llena con `absolute inset-0`, así que el mundo **debe ser 4:3**. Recomendado: 800×600. Si el juego es vertical (tablero de Tetris 300×600), propón colocar el tablero centrado o a la izquierda y un panel lateral en el canvas con el HUD y la vista previa.

**Bloque 2 — Juego**

- **HUD en canvas.** El Reproductor solo muestra `Jugador`, así que todo el HUD de la referencia que esté en DOM pasa al canvas. Confirma qué datos se muestran (`SCORE`, `NIVEL`, `LÍNEAS`, vidas…) y sus etiquetas.
- **Controles.** Mapa de teclas en `e.code`, qué teclas llevan `preventDefault`, el texto de la leyenda (formato `← → MOVER · ESPACIO … · P PAUSA`) y, si la referencia usa ratón, si se mantiene. Recomendado: solo teclado (con aviso `REQUIERE TECLADO` en táctil); el ratón, como opción extra que no cambia el aviso.
- **Fin de partida.** Qué estados terminan la partida y llaman a `onGameOver(score)`. Hay que decidir qué pasa con `win` (p. ej. Arkanoid tras el nivel 5): recomendado, que también abra el modal con la puntuación.
- **Mecánicas.** Qué se mantiene y qué se recorta respecto a la referencia: selector de niveles, ghost piece, power-ups… La pausa interna de la referencia siempre se sustituye por la de React.

**Bloque 3 — Assets y estilo (solo si aplica)**

- **Assets.** Si hay sprites o imágenes: copiarlos a `public/games/<id>/` y cargarlos con `Promise` antes de arrancar el bucle, dibujando `CARGANDO` mientras tanto. La alternativa es redibujar con primitivas vectoriales neón.
- **Sonido.** Recomendado: fuera de alcance, como en SPEC 03. Si entra, va en `public/games/<id>/sounds/`, con un fallo silencioso si el navegador bloquea el autoplay.
- **Recolor neón.** Qué entidad usa cada color de la paleta: `#00f5ff` cian, `#ff006e` magenta, `#f5ff00` amarillo, `#00ff88` verde, `#ffffff` HUD. Tiene que haber `shadowBlur` suave y el color del juego (`color` de la fila) en su elemento principal.

**Juego desde cero:** añade un bloque obligatorio con las reglas (objetivo, cómo se puntúa, condición de fin, progresión de dificultad), las entidades y las constantes. Sin esto no se puede escribir la spec.

Deja de preguntar cuando puedas responder sin asumir nada: qué archivos aparecen o cambian, qué SQL se aplica, cuál es el primer y el último paso, y cómo se verifica.

## Fase 3 — Escribir la spec

1. Sigue `template.md` sección por sección, sustituyendo todos los `<…>`. No dejes ningún marcador ni ningún TODO.
2. Usa el idioma, los estados y los encabezados de las specs existentes (`Estado`, `Depende de`, `Fecha`, `Objetivo`, `Borrador`…).
3. Incluye el **paso 1 de refactor del registro** solo si el registro está en formato antiguo.
4. Incluye el paso de **portada CSS** solo si la fila es nueva.
5. Añade a los criterios de aceptación heredados los **criterios propios de la mecánica**, verificables con sí o no y con números concretos sacados de `game.js` (puntos por acción, velocidad, condición de nivel…).
6. Registra en Decisiones cada respuesta de la Fase 2 con su porqué (Sí/No).

## Fase 4 — Guardar y parar

1. El número es el mayor de `specs/` más uno, con dos dígitos. El archivo es `specs/NN-juego-<id>.md`, donde `<id>` es el id final del catálogo.
2. Estado `Borrador`. Nunca `Aprobado`.
3. Escribe el archivo sin pedir permiso. Pregunta solo si ya existe.
4. Si falta `specs/.spec-config.yml`, no lo crees (eso es cosa de `/spec`). Menciónalo.
5. Confirma al usuario:
   - la ruta de la spec;
   - que está en `Borrador` y hay que pasarla a `Aprobado` tras revisarla;
   - el siguiente paso: `/spec-impl NN-juego-<id>`.
6. **Para.** No implementes, no apliques migraciones y no crees archivos de código.

## Reglas duras

- Nunca escribas código ni ejecutes SQL de escritura (`insert`, `update`, `apply_migration`). Solo lees el catálogo.
- Nunca asumas la fila del catálogo: pregúntala siempre.
- `game.js` (y lo que carga) es la fuente de verdad de un port.
- No copies `game.js` a la spec. La spec describe el port; el código se escribe en `/spec-impl`.
- Una spec por juego. Si el usuario pide varios juegos a la vez, propón una spec para cada uno, en orden.
- Si el juego necesita algo que rompe el contrato de `integration.md` (multijugador, red, controles táctiles, guardar partida), sácalo del alcance y anótalo como spec futura.
