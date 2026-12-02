# SPEC 04 — Catálogo de juegos y leaderboard en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-12-02
> **Objetivo:** Mover el catálogo de juegos y las puntuaciones a las tablas `games` y `scores` de Supabase, de modo que el TOP 10 del Detalle y el Salón de la Fama muestren puntuaciones reales guardadas desde el Reproductor.

## Por qué existe esta spec

Hoy todos los datos son mock:

- El catálogo es el array estático `GAMES` de `lib/games.ts`.
- Los leaderboards salen de `seededScores()` en `lib/scores.ts`, una tabla generada con una semilla.
- `GUARDAR PUNTUACIÓN` escribe en `av_scores` (localStorage), que solo ve el propio navegador.

SPEC 02 dejó los clientes de Supabase listos y SPEC 03 dejó el primer juego real (`asteroides`), que ya produce puntuaciones de verdad.
Esta spec crea las dos primeras tablas y conecta la UI a ellas.

A fecha de esta spec, el esquema `public` de Supabase no tiene ninguna tabla y la autenticación sigue siendo la sesión mock de `lib/session.ts`.

## Alcance

**Entra:**

- **Migración `create_games_and_scores`** (aplicada con el MCP de Supabase, `apply_migration`):
  - Tabla `games` con los 8 juegos actuales de `lib/games.ts` como seed, incluidos `best` y `plays` tal cual (siguen siendo datos mock).
  - Tabla `scores` con las puntuaciones guardadas.
  - Vista `leaderboard`: mejor marca por jugador y juego, con su `rank`.
  - RLS en ambas tablas: lectura pública; inserción anónima en `scores` con validaciones; sin `update` ni `delete`.
- **Tipos generados** `lib/supabase/database.types.ts` (MCP `generate_typescript_types`). Los clientes de SPEC 02 pasan a usar el genérico `Database`.
- **Cliente público sin cookies** `lib/supabase/public.ts`, para lecturas dentro de `"use cache"`.
- **Capa de datos** en servidor:
  - `lib/data/games.ts`: `getGames()` y `getGame(id)`, cacheados con `cacheTag("games")`.
  - `lib/data/scores.ts`: `getLeaderboard(gameId, limit)`, cacheado con `cacheTag("scores:<gameId>")`.
- **Server Action** `app/actions/scores.ts` → `submitScore()`: valida, inserta en `scores` e invalida `scores:<gameId>`.
- **Catálogo desde la BD** en todas las rutas que hoy usan `GAMES`/`getGame`:
  - `/` (Biblioteca): la página obtiene los juegos y los pasa como prop a `components/library.tsx`.
  - `/juegos/[id]` y `/juegos/[id]/jugar`: `generateStaticParams`, `generateMetadata` y la página usan `lib/data/games.ts`.
  - `/salon`: la página obtiene los juegos y los pasa a `components/hall-of-fame.tsx`.
- **TOP 10 del Detalle** con `getLeaderboard(id, 10)`.
- **Salón de la Fama** con datos reales:
  - Podio y tabla de 12 filas por pestaña desde la vista `leaderboard`.
  - `TU MEJOR MARCA EN <JUEGO>` se busca en la vista `leaderboard` por `player_name = user.name`, con su `rank` real.
- **Guardar puntuación** en el modal `FIN DEL JUEGO` de `components/game-player.tsx`:
  - Llama a `submitScore` en lugar de `saveScore` de localStorage.
  - Estados del botón: `GUARDAR PUNTUACIÓN` → `GUARDANDO…` → `¡GUARDADO!`.
  - Si falla: mensaje `ERROR AL GUARDAR` y botón `REINTENTAR`. La puntuación y las iniciales no se pierden.
- **Estados vacío y de error** con el estilo retro existente:
  - Leaderboard sin filas: `SIN MARCAS — SÉ EL PRIMERO`.
  - Leaderboard que no se pudo leer: `SEÑAL PERDIDA` dentro del panel, sin romper el resto de la página.
  - Catálogo que no se pudo leer: `app/error.tsx` retro con botón `REINTENTAR`.
- **Eliminación del mock:**
  - `lib/scores.ts` (`seededScores`, `PLAYERS`) se elimina.
  - `readScores`, `appendScore`, `SavedScore` y la clave `av_scores` se eliminan de `lib/session.ts`.
  - `saveScore` se elimina de `components/session-provider.tsx`.
  - El array `GAMES` y `getGame` se eliminan de `lib/games.ts`, que conserva solo los tipos (`Game`, `GameCategory`, `GameColor`) y `CATS`.

**Fuera de alcance (para futuras specs):**

- Autenticación real y asociar puntuaciones a un `user_id`. Mientras tanto el nombre lo escribe el jugador.
- Antitrampas: validar puntuaciones en servidor, firmas o Edge Functions. Se acepta que hoy cualquiera puede insertar.
- Calcular `best` y `plays` de las tarjetas desde `scores`. Siguen siendo columnas mock.
- Panel de administración para crear o editar juegos.
- Realtime (leaderboard que se actualiza solo).
- Paginación, filtros por fecha (diario/semanal) o leaderboard global de todos los juegos.
- Migrar las entradas antiguas de `av_scores` a Supabase.
- Rate limiting de inserciones.
- Tests automatizados (todavía no hay test runner).

## Modelo de datos

```sql
-- Migración: create_games_and_scores

create table public.games (
  id          text primary key,                 -- slug: "asteroides", "bloque-buster"…
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover       text not null check (cover like 'cover-%'),
  color       text not null check (color in ('cyan','magenta','yellow','green')),
  best        integer not null default 0,       -- mock, como en SPEC 01
  plays       text not null default '0',        -- mock, como en SPEC 01
  sort_order  integer not null,                 -- orden actual del array GAMES
  created_at  timestamptz not null default now()
);

create table public.scores (
  id           bigint generated always as identity primary key,
  game_id      text not null references public.games(id) on delete cascade,
  player_name  text not null check (player_name ~ '^[A-Z0-9_ÁÉÍÓÚÑ ]{1,10}$'),
  score        integer not null check (score between 0 and 10000000),
  created_at   timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at asc);

-- Mejor marca por jugador y juego. Empate: gana la marca más antigua.
create view public.leaderboard with (security_invoker = true) as
select game_id, player_name, score, created_at,
       rank() over (partition by game_id order by score desc, created_at asc) as rank
from (
  select distinct on (game_id, player_name) game_id, player_name, score, created_at
  from public.scores
  order by game_id, player_name, score desc, created_at asc
) best;

-- RLS
alter table public.games  enable row level security;
alter table public.scores enable row level security;
create policy "games: lectura pública"  on public.games  for select to anon, authenticated using (true);
create policy "scores: lectura pública" on public.scores for select to anon, authenticated using (true);
create policy "scores: inserción anónima" on public.scores for insert to anon, authenticated with check (true);
-- Sin políticas de update/delete: nadie puede modificar ni borrar puntuaciones.
-- Las validaciones de formato viven en los CHECK de la tabla.

-- Seed: los 8 juegos de lib/games.ts con sus textos, best, plays y sort_order 1..8.
```

Tipos de la app:

```ts
// lib/games.ts — solo tipos y CATS (GAMES y getGame desaparecen)
export interface Game {
  id: string; title: string; short: string; long: string;
  cat: GameCategory; cover: `cover-${string}`; color: GameColor;
  best: number; plays: string;
}

// lib/scores.ts se elimina. ScoreRow pasa a lib/data/scores.ts:
export interface ScoreRow {
  rank: number;
  name: string;   // player_name
  score: number;
  date: string;   // "DD/MM/AAAA" a partir de created_at
}
```

Contratos:

```ts
// lib/supabase/public.ts — sin cookies; seguro dentro de "use cache"
export function createPublicClient(): SupabaseClient<Database>;

// lib/data/games.ts  ("use cache" + cacheTag("games"))
export async function getGames(): Promise<Game[]>;              // ordenados por sort_order
export async function getGame(id: string): Promise<Game | null>;

// lib/data/scores.ts ("use cache" + cacheTag(`scores:${gameId}`))
export async function getLeaderboard(gameId: string, limit: number): Promise<ScoreRow[]>;

// app/actions/scores.ts ("use server")
export type SubmitScoreResult = { ok: true } | { ok: false; error: string };
export async function submitScore(input: {
  gameId: string;
  playerName: string; // se normaliza con normalizeName()
  score: number;
}): Promise<SubmitScoreResult>;
```

Convenciones:

- Las columnas de la BD van en `snake_case` y los tipos de la app en `camelCase`. La conversión (`player_name` → `name`, `created_at` → `date`) vive solo en `lib/data/`.
- Solo se usa la publishable key. La seguridad de escritura depende de RLS y de los `CHECK`.
- `normalizeName()` de `lib/session.ts` se sigue usando para el nombre del jugador y debe producir valores que cumplan el `CHECK` de `player_name`.
- Los textos visibles van en español y en mayúsculas.

## Plan de implementación

1. **Migración y seed.** Aplicar `create_games_and_scores` con el MCP (`apply_migration`), incluido el seed de los 8 juegos.
   - Verificar con `list_tables` que existen `games` y `scores`, y con `execute_sql` que `games` tiene 8 filas.
   - Revisar `get_advisors` (seguridad) y corregir cualquier aviso sobre la vista o RLS.
   - La app no cambia todavía.
2. **Tipos y clientes.** Generar `lib/supabase/database.types.ts` con `generate_typescript_types`.
   - Añadir el genérico `Database` a `lib/supabase/client.ts` y `lib/supabase/server.ts`.
   - Crear `lib/supabase/public.ts` con `createClient` de `@supabase/supabase-js` y `persistSession: false`.
   - `npm run build` pasa.
3. **Capa de datos de juegos.** Crear `lib/data/games.ts`.
   - Antes de escribirlo, consultar en `node_modules/next/dist/docs/01-app/` `"use cache"`, `cacheTag` y cómo se usa en `generateStaticParams`.
   - Todavía nadie lo usa. `npm run build` pasa.
4. **Catálogo desde la BD.** Migrar `/`, `/juegos/[id]`, `/juegos/[id]/jugar` y `/salon` a `lib/data/games.ts`.
   - `library.tsx` y `hall-of-fame.tsx` reciben `games: Game[]` como prop.
   - Quitar `GAMES` y `getGame` de `lib/games.ts`.
   - Añadir `app/error.tsx` retro con `REINTENTAR`.
   - Todas las rutas se ven igual que antes.
5. **Leaderboard del Detalle.** Crear `lib/data/scores.ts` con `getLeaderboard` sobre la vista `leaderboard`.
   - El TOP 10 de `/juegos/[id]` usa `getLeaderboard(id, 10)` dentro de su propio `<Suspense>`.
   - `components/leaderboard.tsx` muestra `SIN MARCAS — SÉ EL PRIMERO` con cero filas y `SEÑAL PERDIDA` si la lectura falla.
6. **Server Action.** Crear `app/actions/scores.ts` con `submitScore`:
   - Valida que `gameId` existe, que `score` es entero entre 0 y 10.000.000 y normaliza el nombre.
   - Inserta con el cliente de servidor.
   - Invalida `scores:<gameId>` (consultar en los docs de Next si corresponde `updateTag` o `revalidateTag` desde una Server Action).
   - Devuelve `{ ok: false, error }` sin lanzar excepciones al cliente.
7. **Guardar desde el Reproductor.** En `components/game-player.tsx`, el modal llama a `submitScore` con los estados `GUARDANDO…`, `¡GUARDADO!` y `ERROR AL GUARDAR` + `REINTENTAR`.
   - Quitar `saveScore` de `session-provider.tsx` y `readScores`/`appendScore`/`SavedScore` de `lib/session.ts`.
8. **Salón de la Fama.** `app/salon/page.tsx` obtiene en servidor los juegos y el top 12 de cada uno, y los pasa a `hall-of-fame.tsx`.
   - El podio y la tabla usan esos datos. Con menos de 3 marcas, los huecos del podio muestran `—`.
   - `TU MEJOR MARCA` se consulta con el cliente de navegador sobre la vista `leaderboard` (`game_id` + `player_name`) tras montar.
   - Eliminar `lib/scores.ts`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de TypeScript ni de lint.
- [ ] En Supabase existen `games` (8 filas), `scores` y la vista `leaderboard`, con RLS activado en ambas tablas.
- [ ] `get_advisors` de seguridad no devuelve avisos de nivel `ERROR` para estas tablas ni para la vista.
- [ ] El repositorio ya no contiene `seededScores`, `PLAYERS`, `appendScore`, `readScores` ni la cadena `av_scores`.
- [ ] `lib/games.ts` ya no exporta `GAMES` ni `getGame`.
- [ ] `/` muestra los 8 juegos en el mismo orden que antes, y los chips de categoría y la búsqueda funcionan igual.
- [ ] Cambiar el `title` de un juego en la tabla `games` y volver a compilar hace que el nuevo título aparezca en la Biblioteca y en el Detalle.
- [ ] `/juegos/no-existe` sigue mostrando el 404 retro.
- [ ] Con `scores` vacía, el TOP 10 de `/juegos/asteroides` muestra `SIN MARCAS — SÉ EL PRIMERO`.
- [ ] Tras guardar una partida de ASTEROIDES con las iniciales `RAUL`, el TOP 10 de `/juegos/asteroides` muestra `RAUL` con esa puntuación sin reiniciar el servidor.
- [ ] Si `RAUL` guarda dos marcas en el mismo juego, solo aparece una vez en el TOP 10, con la mayor.
- [ ] El botón del modal pasa por `GUARDANDO…` y termina en `¡GUARDADO!`. No se puede pulsar dos veces para duplicar la fila.
- [ ] Con la publishable key inválida en `.env.local`, guardar muestra `ERROR AL GUARDAR` y `REINTENTAR`, y la puntuación sigue visible en el modal.
- [ ] Con la publishable key inválida, el TOP 10 del Detalle muestra `SEÑAL PERDIDA` y el resto de la página se renderiza.
- [ ] Un `insert` directo vía REST con `score = -5` o `player_name = 'nombre_demasiado_largo'` es rechazado por la BD.
- [ ] Un `update` o `delete` sobre `scores` con la publishable key no modifica ninguna fila.
- [ ] `/salon` muestra en la pestaña `ASTEROIDES` el podio y la tabla con las marcas reales, ordenadas de mayor a menor.
- [ ] Con sesión iniciada como `RAUL`, `/salon` muestra `TU MEJOR MARCA EN ASTEROIDES` con la puntuación y el rango reales. Sin marcas muestra `SIN MARCA`.
- [ ] Los juegos sin motor (simulación de SPEC 01) también guardan su puntuación en `scores` desde el modal.
- [ ] `/`, `/juegos/asteroides`, `/juegos/asteroides/jugar` y `/salon` no dejan errores ni avisos de hidratación en la consola del navegador.

## Decisiones

- **Sí:** el catálogo pasa a la tabla `games` de Supabase. Es la base para el FK de `scores` y para futuros juegos sin tocar código.
- **No:** dejar `lib/games.ts` como fuente y crear `games` solo como referencia. Habría dos fuentes de verdad.
- **Sí:** `id` de `games` como `text` (el slug actual). Las URLs `/juegos/[id]` no cambian.
- **Sí:** `best` y `plays` se migran como columnas mock. Calcularlos desde `scores` va en otra spec.
- **Sí:** leaderboard real en el TOP 10 del Detalle y en el Salón de la Fama.
- **No:** leaderboard en las tarjetas de la Biblioteca.
- **Sí:** el ranking muestra la mejor marca por jugador, con la vista `leaderboard` (`DISTINCT ON` + `rank()`). Empate: gana la marca más antigua.
- **No:** listar todas las partidas. Un jugador podría ocupar todo el TOP 10.
- **Sí:** la vista con `security_invoker = true`, para que respete el RLS de `scores`.
- **Sí:** inserción mediante Server Action con validación + RLS de inserción anónima + `CHECK` en la tabla. Es lo más seguro posible sin auth.
- **No:** insertar directamente desde el navegador. Se pierde la validación y la invalidación de caché en servidor.
- **No:** esperar a la spec de Auth para guardar. Se acepta que hoy se puede hacer trampa; queda en riesgos.
- **Sí:** sustituir `av_scores` por Supabase y empezar con `scores` vacía, con estado vacío retro.
- **No:** seed de puntuaciones de ejemplo ni fallback al mock si Supabase falla. Los datos falsos confundirían con los reales.
- **No:** escribir en localStorage y en Supabase a la vez.
- **Sí:** `"use cache"` con `cacheTag("games")` para el catálogo y `cacheTag("scores:<id>")` para cada leaderboard, invalidado al guardar.
- **No:** todo dinámico sin caché. Cada visita consultaría Supabase sin necesidad.
- **Sí:** cliente público sin cookies (`lib/supabase/public.ts`) para las lecturas cacheadas. `cookies()` no puede usarse dentro de `"use cache"`, y estos datos son públicos.
- **Sí:** estados retro explícitos: `SIN MARCAS — SÉ EL PRIMERO`, `SEÑAL PERDIDA`, `ERROR AL GUARDAR` + `REINTENTAR` y `error.tsx`.
- **Sí:** `TU MEJOR MARCA` se busca por nombre en el navegador tras montar. El nombre vive en localStorage y no existe en el servidor.
- **Sí:** tipos `Database` generados con el MCP, como se acordó en SPEC 02 para la primera tabla.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Sin auth, cualquiera puede insertar puntuaciones falsas o con el nombre de otro jugador. | Aceptado hasta la spec de Auth. Los `CHECK` limitan formato y rango; no hay `update` ni `delete`. Queda fuera de alcance. |
| `cookies()` dentro de `"use cache"` rompe el build. | Las lecturas cacheadas usan `lib/supabase/public.ts`, sin cookies. El cliente de servidor solo se usa en la Server Action. |
| `generateStaticParams` consulta Supabase al compilar; si falla, el build falla. | Es el comportamiento esperado: sin catálogo no hay rutas. El error indica qué variable o conexión falla (SPEC 02). |
| El nuevo título o juego en `games` no aparece hasta recompilar, por la caché. | Aceptado: el catálogo cambia poco. Documentado en el criterio de aceptación correspondiente. |
| La vista `leaderboard` lee `scores` con los permisos del propietario y salta RLS. | `security_invoker = true` y revisión con `get_advisors`. |
| `normalizeName()` produce caracteres que no cumplen el `CHECK` (por ejemplo `-` o emojis). | `submitScore` filtra a `[A-Z0-9_ÁÉÍÓÚÑ ]` antes de insertar y devuelve `{ ok: false }` si queda vacío. |
| La API de invalidación (`updateTag` / `revalidateTag`) difiere de lo conocido en Next 16.4. | Consultar `node_modules/next/dist/docs/` antes del paso 6. |
| Doble clic en `GUARDAR PUNTUACIÓN` inserta dos filas. | El botón se deshabilita durante `GUARDANDO…` y tras `¡GUARDADO!`. |

## Qué **no** entra en esta spec

- Autenticación real y `user_id` en las puntuaciones.
- Antitrampas, Edge Functions y rate limiting.
- `best` y `plays` calculados desde `scores`.
- Panel de administración de juegos.
- Realtime.
- Paginación, filtros por fecha y leaderboard global.
- Migración de `av_scores` antiguo.
- Tests automatizados.

Cada uno de estos, si llega, irá en su propia spec.
