"use client";

// Reproductor. Si el juego tiene motor en PLAYABLE_GAMES se juega de verdad en un
// canvas; si no, se mantiene la simulación visual de SPEC 01 (sin lógica de juego).

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { submitScore } from "@/app/actions/scores";
import { useSession } from "@/components/session-provider";
import { PLAYABLE_GAMES } from "@/games/registry";
import type { Game } from "@/lib/games";

interface Run {
  score: number;
  level: number;
}

const INITIAL_RUN: Run = { score: 0, level: 1 };
const INITIAL_LIVES = 3;

/** idle → saving → saved; si falla, saving → error → (REINTENTAR) saving… */
type SaveState = "idle" | "saving" | "saved" | "error";

const SAVE_LABEL: Record<SaveState, string> = {
  idle: "GUARDAR PUNTUACIÓN",
  saving: "GUARDANDO…",
  saved: "¡GUARDADO!",
  error: "REINTENTAR",
};

export function GamePlayer({ game }: { game: Game }) {
  const playable = PLAYABLE_GAMES[game.id];
  const Playable = playable?.Component;
  const { user } = useSession();
  const [run, setRun] = useState<Run>(INITIAL_RUN);
  const lives = INITIAL_LIVES; // la simulación no resta vidas, igual que la plantilla
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  // Cerrojo síncrono: evita un segundo envío antes de que React pinte "GUARDANDO…".
  const savingRef = useRef(false);
  // Solo para juegos con motor real.
  const [endRequested, setEndRequested] = useState(false);
  const [runId, setRunId] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  // null = el jugador aún no ha editado el nombre; se usa el de la sesión (que llega tras montar).
  const [editedName, setEditedName] = useState<string | null>(null);
  const name = editedName ?? user?.name ?? "INVITADO";

  useEffect(() => {
    if (Playable || over || paused) return;
    const t = setInterval(() => {
      setRun((r) => {
        const score = r.score + Math.floor(10 + Math.random() * 90);
        // Igual que la plantilla: sube de nivel al cruzar cada múltiplo de 2500.
        const level = score % 2500 < 100 ? r.level + 1 : r.level;
        return { score, level };
      });
    }, 220);
    return () => clearInterval(t);
  }, [Playable, over, paused]);

  const shownScore = Playable ? finalScore : run.score;

  const restart = () => {
    setRun(INITIAL_RUN);
    setPaused(false);
    setOver(false);
    setSaveState("idle");
    if (Playable) {
      setEndRequested(false);
      setFinalScore(0);
      setRunId((id) => id + 1);
    }
  };

  const onSave = async () => {
    if (savingRef.current || saveState === "saving" || saveState === "saved") return;
    savingRef.current = true;
    setSaveState("saving");
    try {
      const result = await submitScore({ gameId: game.id, playerName: name, score: shownScore });
      setSaveState(result.ok ? "saved" : "error");
    } catch {
      // Fallo de red al llamar a la Server Action.
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  };

  const saveLocked = saveState === "saving" || saveState === "saved";

  const onEnd = () => {
    if (Playable) setEndRequested(true);
    else setOver(true);
  };

  const onGameOver = (score: number) => {
    setFinalScore(score);
    setOver(true);
  };

  const onPauseRequest = () => {
    if (over) return;
    setPaused((p) => !p);
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink!">{name}</div>
          </div>
          {!Playable && (
            <>
              <div className="hud-stat">
                <div className="l">Puntuación</div>
                <div className="v">{run.score.toLocaleString("es-ES")}</div>
              </div>
              <div className="hud-stat lives">
                <div className="l">Vidas</div>
                <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
              </div>
              <div className="hud-stat level">
                <div className="l">Nivel</div>
                <div className="v">{String(run.level).padStart(2, "0")}</div>
              </div>
            </>
          )}
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={(e) => {
              // Sin foco en el botón, Space no lo vuelve a pulsar mientras se juega.
              if (Playable) e.currentTarget.blur();
              setPaused((p) => !p);
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={onEnd}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {Playable ? (
            <Playable
              paused={paused}
              endRequested={endRequested}
              runId={runId}
              onGameOver={onGameOver}
              onPauseRequest={onPauseRequest}
            />
          ) : (
            <div className="game-arena" aria-hidden>
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">PULSA REANUDAR PARA CONTINUAR</div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {playable && (
        <p className="mono mt-4 text-center text-[11px] tracking-[0.16em] text-ink-dim">
          {playable.controls}
        </p>
      )}

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{shownScore.toLocaleString("es-ES")}</div>
            <div className="input-row">
              <input
                value={name}
                onChange={(e) => setEditedName(e.target.value.toUpperCase().slice(0, 10))}
                placeholder="TUS INICIALES"
                aria-label="Tus iniciales"
                disabled={saveLocked}
              />
              <button
                type="button"
                className={"btn " + (saveState === "saved" ? "saved" : saveState === "error" ? "magenta" : "yellow")}
                onClick={onSave}
                disabled={saveLocked}
                aria-busy={saveState === "saving"}
              >
                {SAVE_LABEL[saveState]}
              </button>
            </div>
            <div className="save-status" role="status" aria-live="polite">
              {saveState === "error" && <span className="save-error">▸ ERROR AL GUARDAR_</span>}
            </div>
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
