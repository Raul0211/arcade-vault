# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault: an online platform for playing retro arcade games and competing for the highest score. UI copy, specs and code comments are in **Spanish**.

Built so far (see `specs/`, all implemented):

| Spec | What it added |
|------|---------------|
| 01 `mvp-pantallas-visuales` | Retro/neón UI: library (`/`), game detail (`/juegos/[id]`), player (`/juegos/[id]/jugar`), Salón de la Fama (`/salon`), login (`/login`), 404 and error pages |
| 02 `integracion-supabase` | Supabase clients (`lib/supabase/`), env validation, `/estado` diagnostics page |
| 03 `juego-asteroides` | First real game (ASTEROIDES, canvas engine) and the `games/registry.ts` pattern |
| 04 `leaderboard-y-tabla-juegos` | Catalog read from the `games` table, leaderboard from the `leaderboard` view, score saving via Server Action |
| 05 `juego-caida` | CAÍDA (Tetris port), luego renombrado a TETRIS (`tetris`) |
| 06 `juego-bloque-buster` | BLOQUE BUSTER (Arkanoid port, with levels), luego renombrado a ARKANOID (`arkanoid`) |

Still **mock**: the session/login (`lib/session.ts`, `components/auth-form.tsx` — player name in `localStorage`, no real auth), and the `best`/`plays` columns of `games`. The catalog only contains implemented games (the placeholder rows `serpentina`, `gloton`, `invasores`, `ranaria`, `duelo-pixel` and their covers were removed, along with the `VERSUS` filter chip); a game in the table but not in the registry would fall back to a simulated score loop in the player.

## Spec Driven Design and skills

Development follows **Spec Driven Design**. Write the spec before implementing a feature. Skills live in `.claude/skills/` (mirrored in `.agents/skills/`, versions pinned in `skills-lock.json`):

- `/spec` — guided spec designer; writes `specs/NN-slug.md`. From https://github.com/Klerith/fernando-skills (`npx skills@latest add Klerith/fernando-skills`).
- `/spec-impl <NN-spec-name>` — implements a spec whose status is "Aprobado": creates branch `spec-NN-slug` and works step by step. Behavior configured in `specs/.spec-config.yml` (`AutoCreateBranch: true`, `AutoCommitSteps: false`). When done, update the spec header to `**Estado:** Implementado`.
- `/add-game <reference folder or game name>` — project-specific skill. Produces a game spec (does not write code) for porting a game from `references/started-games/` or designing one from scratch, prefilled with the SPEC 03/04 patterns. Supporting files: `template.md`, `integration.md` (the real integration contract), `porting.md` (porting checklist). Implement afterwards with `/spec-impl`.
- `/frontend-design` — **Usa siempre /frontend-design para diseñar la interfaz de usuario** (including new `cover-*` game covers).

Reference material (not part of the app): `references/templates/` (original JSX/CSS mockups of the UI), `references/started-games/` (standalone vanilla-JS games used as porting sources; their `game.js` is the source of truth over their README) and `references/implemented-games.md` (table of the games in the catalog: id, title, short description; keep it in sync when adding, renaming or removing a game).

## Commands

```bash
npm run dev       # dev server (Turbopack)
npm run build     # production build (also type-checks)
npm run lint      # ESLint 9 flat config
npx tsc --noEmit  # type-check only
```

No test runner is configured. Verify UI changes in the browser (Playwright MCP is available).

## Stack and non-obvious configuration

- **Next.js 16.4.6 / React 19.3 (App Router, `app/`)**. As AGENTS.md says, APIs differ from older Next.js; the bundled docs live in `node_modules/next/dist/docs/` (`01-app/` for the App Router). Check them before using Next APIs.
- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, and `experimental.agentFeedback`. With Cache Components on, data fetching follows the `"use cache"` / `cacheTag` / Suspense model.
- Route props use the globally generated helper types (`LayoutProps<"/">`, `PageProps<...>`) instead of hand-written prop types.
- **Tailwind CSS v4** via Turbopack's `@tailwindcss/turbopack` loader — no `postcss.config` or `tailwind.config`. Theme tokens (`bg`, `ink`, `cyan`, `magenta`, `yellow`, `green`, `gold`…, fonts `pixel`/`mono`) are defined in `app/globals.css` via `@theme inline`; game cover classes (`cover-*`) also live there. Fonts: Press Start 2P, Courier Prime, JetBrains Mono (`app/layout.tsx`).
- Import alias `@/*` maps to the repo root.

## Supabase

- Env vars in `.env.local` (template: `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `lib/supabase/env.ts` reads them literally (required for client bundling) and throws if missing.
- The Supabase MCP server is configured in `.mcp.json`. Prefer read-only SQL for inspection; schema changes go through migrations.
- Schema (types in `lib/supabase/database.types.ts`, regenerate after schema changes):
  - `games` — catalog (`id` slug, `title`, `short`, `long`, `cat`, `cover`, `color`, `best`, `plays`, `sort_order`); `CHECK`s constrain `cat`/`cover`/`color`.
  - `scores` — `game_id` → `games.id`, `player_name` (CHECK: `A-Z0-9_ÁÉÍÓÚÑ ` and spaces), `score`.
  - `leaderboard` view — best score per player per game with `rank`.
- Three clients, pick the right one:
  - `lib/supabase/public.ts` `createPublicClient()` — no cookies, `cache: "no-store"` fetch; the **only** one allowed inside `"use cache"` functions.
  - `lib/supabase/server.ts` `createClient()` — uses `cookies()`; for Server Actions / request-time server code, never inside `"use cache"`.
  - `lib/supabase/client.ts` — browser client for `"use client"` components.

## Architecture

- **Data layer** `lib/data/`: `getGames()`, `getGame(id)` (`cacheTag("games")`) and `getLeaderboard(gameId, limit)` (`cacheTag("scores:<gameId>")`). They throw on error; pages either let `app/error.tsx` catch it or catch locally and show `SEÑAL PERDIDA`.
- **Mutations** `app/actions/scores.ts` `submitScore()` — Server Action that validates input (treat it as a public endpoint), normalizes the name with `toScorePlayerName`, inserts into `scores`, and calls `updateTag("scores:<gameId>")`. Never throws; returns `{ ok, error }`.
- **App types** `lib/games.ts` (`Game`, `GameCategory`, `GameColor`, `CATS`); `lib/format.ts` for score/date formatting.
- **Player** `components/game-player.tsx` — client component handling pause, FIN, game-over modal and score saving (`GUARDAR PUNTUACIÓN → GUARDANDO… → ¡GUARDADO!`). Uses the game's engine if it is in `PLAYABLE_GAMES`, otherwise the simulation.
- **Games** — each game has:
  - `games/<id>/engine.ts` + `types.ts`: framework-free engine, no globals, created by a factory (`createXEngine(canvas, callbacks)`), exposing `pause/resume/restart/end/destroy` and calling `onGameOver(score)` once and `onPauseRequest()`. Logical world is **800×600 (4:3)** to fill the `.crt-screen`; HUD is drawn on the canvas; neon palette with `shadowBlur`.
  - `components/games/<id>-canvas.tsx`: `"use client"` wrapper implementing `GameCanvasProps` (`paused`, `endRequested`, `runId`, `onGameOver`, `onPauseRequest`), callbacks kept in refs so the engine is not recreated, shows `REQUIERE TECLADO` on touch-only devices.
  - An entry in `games/registry.ts` `PLAYABLE_GAMES` (`{ Component, controls }`, where `controls` is the legend under the CRT) and a matching row in the `games` table.
  - Current games: `asteroides`, `tetris`, `arkanoid`. To add a new one, start with `/add-game`.
