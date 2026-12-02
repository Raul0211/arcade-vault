"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session-provider";
import type { ScoreRow } from "@/lib/data/scores";
import { formatScoreDate, pad2 } from "@/lib/format";
import type { Game } from "@/lib/games";
import { toScorePlayerName } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

/** Top 12 por juego; `null` = no se pudo leer (SEÑAL PERDIDA). */
export type Boards = Record<string, ScoreRow[] | null>;

/** Resultado de buscar TU MEJOR MARCA para una combinación juego + nombre. */
type YouLookup =
  | { key: string; status: "ok"; row: ScoreRow | null }
  | { key: string; status: "error" };

const TOP_CLASS = [" top1", " top2", " top3"];

export function HallOfFame({ games, boards }: { games: Game[]; boards: Boards }) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0].id);

  const game = games.find((g) => g.id === tab) ?? games[0];
  const rows = boards[tab] ?? null;
  const [first, second, third] = rows ?? [];

  // TU MEJOR MARCA: el nombre vive en localStorage, así que se busca en el
  // navegador tras montar, sobre la vista `leaderboard` (game_id + player_name).
  const playerName = user ? toScorePlayerName(user.name) : "";
  const youKey = `${tab}|${playerName}`;
  const [you, setYou] = useState<YouLookup | null>(null);

  useEffect(() => {
    if (!playerName) return;
    let cancelled = false;
    const key = `${tab}|${playerName}`;

    createClient()
      .from("leaderboard")
      .select("player_name, score, created_at, rank")
      .eq("game_id", tab)
      .eq("player_name", playerName)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setYou({ key, status: "error" });
          return;
        }
        setYou({
          key,
          status: "ok",
          row: data
            ? {
                rank: data.rank ?? 0,
                name: data.player_name ?? playerName,
                score: data.score ?? 0,
                date: data.created_at ? formatScoreDate(data.created_at) : "",
              }
            : null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [tab, playerName]);

  // Solo vale el resultado de la combinación actual; si no, aún está cargando.
  const youNow = you?.key === youKey ? you : null;
  const youRow = youNow?.status === "ok" ? youNow.row : null;
  const youScoreText = !playerName
    ? "SIN MARCA" // nombre sin caracteres válidos: nunca puede tener marca guardada
    : !youNow
      ? "…"
    : youNow.status === "error"
      ? "SEÑAL PERDIDA"
      : youRow
        ? youRow.score.toLocaleString("es-ES")
        : "SIN MARCA";

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (tab === g.id ? " active" : "")}
            aria-pressed={tab === g.id}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot place="silver" rank="02" row={second} />
        <PodiumSlot place="gold" rank="01" row={first} />
        <PodiumSlot place="bronze" rank="03" row={third} />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows === null && (
          <div key={`${tab}-error`} className="lb-state" role="alert">
            <div className="t text-magenta">
              SEÑAL PERDIDA<span className="blink">_</span>
            </div>
            <div className="d">No se pudieron leer las puntuaciones.</div>
          </div>
        )}
        {rows?.length === 0 && (
          <div key={`${tab}-empty`} className="lb-state">
            <div className="t text-cyan">SIN MARCAS — SÉ EL PRIMERO</div>
          </div>
        )}
        {rows?.map((r, i) => (
          // key con tab: al cambiar de chip las filas se vuelven a animar
          <div
            key={`${tab}-${r.rank}-${r.name}`}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{pad2(r.rank)}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{r.score.toLocaleString("es-ES")}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              key={`${tab}-you`}
              className="tr you"
              style={{ animationDelay: `${(rows?.length ?? 0) * 50 + 50}ms` }}
            >
              <div className="rk text-yellow!">{youRow ? `#${pad2(youRow.rank)}` : "—"}</div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">{youScoreText}</div>
              <div className="dt">{youRow ? youRow.date : "—"}</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

/** Hueco del podio. Sin marca para esa posición muestra `—`. */
function PodiumSlot({ place, rank, row }: { place: "gold" | "silver" | "bronze"; rank: string; row?: ScoreRow }) {
  const gold = place === "gold";
  return (
    <div className={`podium-slot ${place}`}>
      {gold && <div className="pixel text-[9px] tracking-[0.18em]! text-gold">CAMPEÓN</div>}
      <div className={"rank-num" + (gold ? " mt-1 text-[36px]!" : "")}>{rank}</div>
      <div className="name">{row?.name ?? "—"}</div>
      <div className={"score" + (gold ? " text-[20px]!" : "")}>{row ? row.score.toLocaleString("es-ES") : "—"}</div>
      <div className="date">{row?.date ?? "—"}</div>
    </div>
  );
}
