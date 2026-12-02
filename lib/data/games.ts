import { cacheTag } from "next/cache";

import type { Game, GameCategory, GameColor } from "@/lib/games";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

/** Columnas de `games` que necesita la app (sin `sort_order` ni `created_at`). */
const GAME_COLUMNS = "id, title, short, long, cat, cover, color, best, plays";

type GameRow = Pick<
  Tables<"games">,
  "id" | "title" | "short" | "long" | "cat" | "cover" | "color" | "best" | "plays"
>;

/**
 * Convierte una fila de la BD al tipo de la app. Los `CHECK` de la tabla
 * garantizan que `cat`, `cover` y `color` tienen valores válidos.
 */
function toGame(row: GameRow): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat as GameCategory,
    cover: row.cover as Game["cover"],
    color: row.color as GameColor,
    best: row.best,
    plays: row.plays,
  };
}

/**
 * Catálogo completo ordenado por `sort_order`.
 * Lanza un error si no se puede leer: lo recoge `app/error.tsx`.
 */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");

  const { data, error } = await createPublicClient()
    .from("games")
    .select(GAME_COLUMNS)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`[games] No se pudo leer el catálogo: ${error.message}`);
  }

  return data.map(toGame);
}

/**
 * Un juego por su slug, o `null` si no existe.
 * Lanza un error si no se puede leer: lo recoge `app/error.tsx`.
 */
export async function getGame(id: string): Promise<Game | null> {
  "use cache";
  cacheTag("games");

  const { data, error } = await createPublicClient()
    .from("games")
    .select(GAME_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`[games] No se pudo leer el juego "${id}": ${error.message}`);
  }

  return data ? toGame(data) : null;
}
