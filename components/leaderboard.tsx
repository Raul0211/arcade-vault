import type { ScoreRow } from "@/lib/scores";

const TOP_CLASS = ["top1", "top2", "top3"];

export function Leaderboard({ title, rows }: { title: string; rows: ScoreRow[] }) {
  return (
    <div className="leaderboard">
      <h3>{title}</h3>
      {rows.map((r, i) => (
        <div key={r.rank} className={`lb-row ${TOP_CLASS[i] ?? ""}`}>
          <span className="rk">{String(r.rank).padStart(2, "0")}</span>
          <span className="pl">{r.name}</span>
          <span className="sc">{r.score.toLocaleString("es-ES")}</span>
        </div>
      ))}
    </div>
  );
}
