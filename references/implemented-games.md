# Juegos de Arcade Vault

> Generado el 2026-12-04 a partir de la tabla `public.games` de Supabase y de `games/registry.ts`.

La tabla `games` tiene **8 juegos** en el catálogo, pero solo **3 están implementados** con motor real (registrados en `PLAYABLE_GAMES`). Los demás se muestran en el catálogo y usan la simulación del Reproductor.

`best` y `plays` son datos mock de la tabla `games`; las marcas reales salen de `scores` / la vista `leaderboard`.

## Juegos implementados

### BLOQUE BUSTER (`bloque-buster`)

| Campo | Valor |
|-------|-------|
| Categoría | ARCADE |
| Color / portada | `cyan` / `cover-bricks` |
| Orden en catálogo | 1 |
| Origen | Port de `references/started-games/04-arkanoid` — SPEC 06 |
| Código | `games/bloque-buster/` · `components/games/bloque-buster-canvas.tsx` |
| Controles | ← → MOVER · RATÓN MOVER · P PAUSA |
| Puntuaciones guardadas | 1 (máxima: 30) |

**Resumen:** Rebota la pelota y derriba cinco muros de neón.

Mueve la pala con las flechas o con el ratón y rebota la pelota contra muros de bloques de neón. Cada bloque roto suma 10 puntos. Son cinco muros, cada uno con su patrón (completo, pirámide, ajedrez, muro con huecos y marco con cruz), y en cada uno la pelota va un 10 % más rápida. Tienes tres vidas: si la pelota cae, pierdes una. Derriba el quinto muro para cerrar la partida.

### CAÍDA (`caida`)

| Campo | Valor |
|-------|-------|
| Categoría | PUZZLE |
| Color / portada | `magenta` / `cover-tetro` |
| Orden en catálogo | 2 |
| Origen | Port de `references/started-games/03-tetris` — SPEC 05 |
| Código | `games/caida/` · `components/games/caida-canvas.tsx` |
| Controles | ← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA |
| Puntuaciones guardadas | 1 (máxima: 196) |

**Resumen:** Encaja ocho piezas, tuerca incluida, y limpia líneas.

Las piezas caen en un pozo de 10×20: las siete clásicas y la tuerca, un anillo con hueco que complica cualquier plan. Muévelas, rótalas y suéltalas de golpe guiándote por su silueta. Cada línea limpia suma puntos multiplicados por el nivel, y cada 10 líneas la caída se acelera.

### ASTEROIDES (`asteroides`)

| Campo | Valor |
|-------|-------|
| Categoría | SHOOTER |
| Color / portada | `yellow` / `cover-rocas` |
| Orden en catálogo | 6 |
| Origen | Port de `references/started-games/02-asteroids` — SPEC 03 (antes `rocas`) |
| Código | `games/asteroides/` · `components/games/asteroides-canvas.tsx` |
| Controles | ← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA |
| Puntuaciones guardadas | 1 (máxima: 240) |

**Resumen:** Pilota tu nave vectorial y parte asteroides en pedazos.

Tu nave vectorial flota en un campo de asteroides sin bordes: lo que sale por un lado entra por el otro. Rota, propulsa y dispara para partir cada roca grande en dos medianas y cada mediana en dos pequeñas. Recoge el power-up 3x para disparar en abanico durante unos segundos y limpia el campo para saltar al siguiente nivel.

## En el catálogo, sin implementar

Tienen fila en `games` pero no motor: el Reproductor usa la simulación de puntuación.

| Orden | id | Título | Categoría | Color | Portada | Resumen |
|-------|----|--------|-----------|-------|---------|---------|
| 3 | `serpentina` | SERPENTINA | ARCADE | green | `cover-snake` | Crece sin morder tu propia cola. |
| 4 | `gloton` | GLOTÓN | ARCADE | yellow | `cover-glot` | Devora puntos y escapa de los fantasmas. |
| 5 | `invasores` | INVASORES | SHOOTER | green | `cover-invaders` | Defiende el planeta de filas alienígenas. |
| 7 | `ranaria` | RANARIA | ARCADE | green | `cover-rana` | Cruza la autopista de pixeles. |
| 8 | `duelo-pixel` | DUELO PIXEL | VERSUS | cyan | `cover-duelo` | Dos paletas. Una pelota. Reflejos máximos. |

Para implementar uno de estos juegos, empieza con `/add-game <nombre>`.
