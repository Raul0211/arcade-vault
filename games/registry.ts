import type { ComponentType } from "react";
import { AsteroidesCanvas } from "@/components/games/asteroides-canvas";

export interface GameCanvasProps {
  paused: boolean;
  /** Pasa a true cuando el jugador pulsa FIN; el componente llama a engine.end(). */
  endRequested: boolean;
  /** Cambia en cada JUGAR DE NUEVO; el componente llama a engine.restart(). */
  runId: number;
  onGameOver(finalScore: number): void;
  onPauseRequest(): void;
}

/** Juegos con motor real. Los ids que no aparecen aquí usan la simulación del Reproductor. */
export const PLAYABLE_GAMES: Partial<Record<string, ComponentType<GameCanvasProps>>> = {
  asteroides: AsteroidesCanvas,
};
