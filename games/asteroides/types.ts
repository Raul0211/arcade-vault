export type AsteroidsPhase = "playing" | "dead" | "gameover";

export interface AsteroidsCallbacks {
  /** Se llama una sola vez por partida: al perder la última vida o tras end(). */
  onGameOver(finalScore: number): void;
  /** El jugador pulsó P/Escape o la página perdió el foco. React decide y llama a pause()/resume(). */
  onPauseRequest(): void;
}

export interface AsteroidsEngine {
  /** Congela update() y deja de leer input de juego; el último frame queda visible. */
  pause(): void;
  /** Reanuda sin un salto de dt (se reinicia lastTime). */
  resume(): void;
  /** Nueva partida: score 0, lives 3, level 1, 4 asteroides grandes. */
  restart(): void;
  /** Termina la partida ya y llama a onGameOver(score) si no se había llamado. */
  end(): void;
  /** Cancela el rAF y quita todos los listeners; la instancia no se reutiliza. */
  destroy(): void;
}
