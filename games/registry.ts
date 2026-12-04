import type { ComponentType } from "react";
import { AsteroidesCanvas } from "@/components/games/asteroides-canvas";
import { ArkanoidCanvas } from "@/components/games/arkanoid-canvas";
import { TetrisCanvas } from "@/components/games/tetris-canvas";

export interface GameCanvasProps {
  paused: boolean;
  /** Pasa a true cuando el jugador pulsa FIN; el componente llama a engine.end(). */
  endRequested: boolean;
  /** Cambia en cada JUGAR DE NUEVO; el componente llama a engine.restart(). */
  runId: number;
  onGameOver(finalScore: number): void;
  onPauseRequest(): void;
}

export interface PlayableGame {
  Component: ComponentType<GameCanvasProps>;
  /** Leyenda bajo el CRT. */
  controls: string;
}

/** Juegos con motor real. Los ids que no aparecen aquí usan la simulación del Reproductor. */
export const PLAYABLE_GAMES: Partial<Record<string, PlayableGame>> = {
  asteroides: {
    Component: AsteroidesCanvas,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA",
  },
  tetris: {
    Component: TetrisCanvas,
    controls: "← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA",
  },
  arkanoid: {
    Component: ArkanoidCanvas,
    controls: "← → MOVER · RATÓN MOVER · P PAUSA",
  },
};
