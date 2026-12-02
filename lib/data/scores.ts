import { cacheTag } from "next/cache";

import { formatScoreDate } from "@/lib/format";
import { createPublicClient } from "@/lib/supabase/public";

export interface ScoreRow {
  rank: number;
  /** `player_name` */
  name: string;
  score: number;
  /** "DD/MM/AAAA" a partir de `created_at` */
  date: string;
}

/**
 * Mejores marcas de un juego (una por jugador) desde la vista `leaderboard`,
 * ordenadas por `rank`. Lanza un error si no se puede leer: quien la llama
 * decide cómo mostrarlo (`SEÑAL PERDIDA`).
 */
export async function getLeaderboard(gameId: string, limit: number): Promise<ScoreRow[]> {
  "use cache";
  cacheTag(`scores:${gameId}`);

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("player_name, score, created_at, rank")
    .eq("game_id", gameId)
    .order("rank", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`[scores] No se pudo leer el leaderboard de "${gameId}": ${error.message}`);
  }

  // Las columnas de una vista llegan como nullables en los tipos generados,
  // aunque en la práctica nunca son null (salen de columnas NOT NULL).
  return data.map((r) => ({
    rank: r.rank ?? 0,
    name: r.player_name ?? "",
    score: r.score ?? 0,
    date: r.created_at ? formatScoreDate(r.created_at) : "",
  }));
}
