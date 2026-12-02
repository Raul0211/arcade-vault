"use server";

import { updateTag } from "next/cache";

import { getGame } from "@/lib/data/games";
import { normalizeName } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type SubmitScoreResult = { ok: true } | { ok: false; error: string };

const MAX_SCORE = 10_000_000;

/** Caracteres que admite el CHECK de `scores.player_name`. */
const NOT_ALLOWED_IN_NAME = /[^A-Z0-9_ÁÉÍÓÚÑ ]/g;

/**
 * Guarda una puntuación en `scores` e invalida el leaderboard de ese juego.
 * Nunca lanza: cualquier fallo vuelve como `{ ok: false, error }`.
 */
export async function submitScore(input: {
  gameId: string;
  playerName: string;
  score: number;
}): Promise<SubmitScoreResult> {
  try {
    // Una Server Action es un endpoint público: no se fía de los tipos.
    const { gameId, playerName, score } = input ?? {};

    if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > MAX_SCORE) {
      return { ok: false, error: "PUNTUACIÓN NO VÁLIDA" };
    }

    if (typeof playerName !== "string") {
      return { ok: false, error: "NOMBRE NO VÁLIDO" };
    }
    // normalizeName → mayúsculas y máx. 10; luego se quitan los caracteres
    // que no admite el CHECK de la BD (guiones, emojis, ü…).
    const name = normalizeName(playerName).replace(NOT_ALLOWED_IN_NAME, "").trim();
    if (name === "") {
      return { ok: false, error: "NOMBRE NO VÁLIDO" };
    }

    if (typeof gameId !== "string" || !(await getGame(gameId))) {
      return { ok: false, error: "JUEGO NO ENCONTRADO" };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score });

    if (error) {
      console.error(`[scores] No se pudo guardar la puntuación: ${error.message}`);
      return { ok: false, error: "ERROR AL GUARDAR" };
    }

    updateTag(`scores:${gameId}`);
    return { ok: true };
  } catch (error) {
    console.error("[scores] Error inesperado al guardar la puntuación:", error);
    return { ok: false, error: "ERROR AL GUARDAR" };
  }
}
