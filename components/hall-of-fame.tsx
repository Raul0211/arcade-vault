"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";
import { seededScores } from "@/lib/scores";
import { readScores, type SavedScore } from "@/lib/session";

const TOP_CLASS = [" top1", " top2", " top3"];
const pad2 = (n: number) => String(n).padStart(2, "0");
const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export function HallOfFame({ games }: { games: Game[] }) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0].id);
  const [saved, setSaved] = useState<SavedScore[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lee av_scores tras montar (evita errores de hidratación)
    setSaved(readScores());
  }, []);

  const game = games.find((g) => g.id === tab) ?? games[0];
  const rows = useMemo(() => seededScores(tab.length * 23 + 7, 12), [tab]);

  // Mejor puntuación real guardada en av_scores para el juego elegido.
  const best = useMemo(
    () =>
      saved
        .filter((s) => s.game === tab)
        .reduce<SavedScore | null>((top, s) => (!top || s.score > top.score ? s : top), null),
    [saved, tab],
  );
  // Posición que ocuparía entre las 12 filas mock.
  const youRank = best ? rows.filter((r) => r.score > best.score).length + 1 : null;

  const [first, second, third] = rows;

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
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <div className="name">{second.name}</div>
          <div className="score">{second.score.toLocaleString("es-ES")}</div>
          <div className="date">{second.date}</div>
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em]! text-gold">CAMPEÓN</div>
          <div className="rank-num mt-1 text-[36px]!">01</div>
          <div className="name">{first.name}</div>
          <div className="score text-[20px]!">{first.score.toLocaleString("es-ES")}</div>
          <div className="date">{first.date}</div>
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{third.name}</div>
          <div className="score">{third.score.toLocaleString("es-ES")}</div>
          <div className="date">{third.date}</div>
        </div>
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          // key con tab: al cambiar de chip las filas se vuelven a animar
          <div key={`${tab}-${r.rank}`} className={"tr" + (TOP_CLASS[i] ?? "")} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="rk">#{pad2(r.rank)}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{r.score.toLocaleString("es-ES")}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div key={`${tab}-you`} className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              <div className="rk text-yellow!">{youRank ? `#${pad2(youRank)}` : "—"}</div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">
                {best ? best.score.toLocaleString("es-ES") : "SIN MARCA"}
              </div>
              <div className="dt">{best ? fmtDate(best.at) : "—"}</div>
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
