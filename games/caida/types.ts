export type TetrisPhase = "playing" | "gameover";

export interface TetrisCallbacks {
  /** Se llama una sola vez por partida: al perder (la pieza nueva no cabe) o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. React decide y llama a pause()/resume(). */
  onPauseRequest(): void;
}

export interface TetrisEngine {
  /** Congela update() y deja de leer input de juego; el último frame queda visible. */
  pause(): void;
  /** Reanuda sin un salto de dt (se reinicia lastTime). */
  resume(): void;
  /** Nueva partida: tablero vacío, score 0, líneas 0, nivel 1, gravedad 1 s, piezas nuevas. */
  restart(): void;
  /** Termina la partida ya y llama a onGameOver(score) si no se había llamado. */
  end(): void;
  /** Cancela el rAF y quita todos los listeners; la instancia no se reutiliza. */
  destroy(): void;
}
