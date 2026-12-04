import type { ComponentType } from "react";
import { AsteroidesCanvas } from "@/components/games/asteroides-canvas";
import { BloqueBusterCanvas } from "@/components/games/bloque-buster-canvas";
import { CaidaCanvas } from "@/components/games/caida-canvas";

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
  caida: {
    Component: CaidaCanvas,
    controls: "← → MOVER · ↑ ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA",
  },
  "bloque-buster": {
    Component: BloqueBusterCanvas,
    controls: "← → MOVER · RATÓN MOVER · P PAUSA",
  },
};
