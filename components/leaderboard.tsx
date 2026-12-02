import type { ScoreRow } from "@/lib/data/scores";

const TOP_CLASS = ["top1", "top2", "top3"];

/**
 * Panel de puntuaciones.
 * - `rows` vacío → `SIN MARCAS — SÉ EL PRIMERO`.
 * - `status="error"` → `SEÑAL PERDIDA` (la lectura falló).
 * - `status="loading"` → `CARGANDO…` (fallback de Suspense).
 */
export function Leaderboard({
  title,
  rows = [],
  status = "ok",
}: {
  title: string;
  rows?: ScoreRow[];
  status?: "ok" | "loading" | "error";
}) {
  return (
    <div className="leaderboard">
      <h3>{title}</h3>
      {status === "loading" && (
        <div className="lb-state" aria-busy="true">
          <div className="t text-ink-faint">
            CARGANDO<span className="blink">_</span>
          </div>
        </div>
      )}
      {status === "error" && (
        <div className="lb-state" role="alert">
          <div className="t text-magenta">
            SEÑAL PERDIDA<span className="blink">_</span>
          </div>
          <div className="d">No se pudieron leer las puntuaciones.</div>
        </div>
      )}
      {status === "ok" && rows.length === 0 && (
        <div className="lb-state">
          <div className="t text-cyan">SIN MARCAS — SÉ EL PRIMERO</div>
        </div>
      )}
      {status === "ok" &&
        rows.map((r, i) => (
          <div key={`${r.rank}-${r.name}`} className={`lb-row ${TOP_CLASS[i] ?? ""}`}>
            <span className="rk">{String(r.rank).padStart(2, "0")}</span>
            <span className="pl">{r.name}</span>
            <span className="sc">{r.score.toLocaleString("es-ES")}</span>
          </div>
        ))}
    </div>
  );
}
