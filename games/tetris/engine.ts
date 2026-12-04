/**
 * Motor de TETRIS, portado de references/started-games/03-tetris/game.js.
 *
 * Sin React y sin globales: todo el estado mutable vive dentro de la instancia
 * que devuelve createTetrisEngine(). Las piezas (incluida la tuerca), la
 * rotación con wall kicks, la puntuación y la gravedad son las de game.js.
 * Cambian los colores (tema neón), el HUD (dibujado en el canvas), la escala
 * HiDPI, la auto-repetición (DAS propio) y el fin de partida, que se notifica
 * con onGameOver en lugar del overlay.
 */
import type { TetrisCallbacks, TetrisEngine, TetrisPhase } from "./types";

export const WORLD_W = 800;
export const WORLD_H = 600;

const W = WORLD_W;
const H = WORLD_H;

// ── Tablero ──────────────────────────────────────────────────────────────────
const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const BOARD_X = 250; // tablero 300×600 centrado en el mundo 800×600
const BOARD_Y = 0;
const BOARD_W = COLS * BLOCK;
const BOARD_H = ROWS * BLOCK;

// ── Reglas ───────────────────────────────────────────────────────────────────
const LINE_SCORES = [0, 100, 300, 500, 800];
const KICKS = [0, -1, 1, -2, 2];
const DAS_DELAY = 0.17; // s antes de empezar a repetir
const DAS_INTERVAL = 0.05; // s entre repeticiones

/** Gravedad en segundos: igual que max(100, 1000 - (level-1)*90) ms de game.js. */
const dropIntervalFor = (level: number) => Math.max(0.1, 1 - (level - 1) * 0.09);

// Matrices idénticas a game.js. El valor de cada celda es el tipo de pieza.
const PIECES: (number[][] | null)[] = [
  null,
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  [[8, 8, 8], [8, 0, 8], [8, 8, 8]], // N (tuerca)
];

// ── Colores (tema neón) ──────────────────────────────────────────────────────
const COLORS: (string | null)[] = [
  null,
  "#00f5ff", // I
  "#f5ff00", // O
  "#ff006e", // T
  "#00ff88", // S
  "#ff4fa0", // Z
  "#4d7cff", // J
  "#ff7700", // L
  "#e6e9ff", // N (tuerca)
];
const COLOR_GAME = "#ff006e"; // magenta: borde del tablero y etiquetas
const COLOR_HUD = "#ffffff";
const COLOR_GRID = "rgba(255,255,255,0.06)";
const COLOR_HIGHLIGHT = "rgba(255,255,255,0.12)";
const GHOST_ALPHA = 0.2;
const GLOW = 8;

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

interface Piece {
  type: number;
  shape: number[][];
  x: number;
  y: number;
}

type Board = number[][];

function createBoard(): Board {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}

function randomPiece(): Piece {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = (PIECES[type] as number[][]).map((row) => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function rotateCW(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array<number>(rows).fill(0));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function createTetrisEngine(canvas: HTMLCanvasElement, callbacks: TetrisCallbacks): TetrisEngine {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // Fuente del HUD: la familia resuelta del canvas (next/font genera nombres).
  const resolvedFamily = getComputedStyle(canvas).fontFamily;
  const hudFamily = resolvedFamily ? `${resolvedFamily}, monospace` : "monospace";

  // ── Estado de la instancia ──
  let board: Board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropInterval = dropIntervalFor(1);
  let dropAccum = 0;
  let phase: TetrisPhase = "playing";
  let gameOverNotified = false;

  // Input: teclas mantenidas y DAS.
  const held = new Set<string>();
  let dasDir: -1 | 1 | 0 = 0;
  let dasTimer = 0;
  let downTimer = 0;

  let paused = false;
  let destroyed = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let dpr = 0;

  // ── Escala HiDPI ──
  function syncResolution() {
    const nextDpr = window.devicePixelRatio || 1;
    if (nextDpr === dpr) return;
    dpr = nextDpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ── Reglas (portadas de game.js) ──
  function collide(shape: number[][], ox: number, oy: number): boolean {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function tryMove(dx: number) {
    if (!collide(current.shape, current.x + dx, current.y)) current.x += dx;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c]) board[current.y + r][current.x + c] = current.shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array<number>(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      lines += cleared;
      // Se multiplica por el nivel anterior a sumar las líneas, como en game.js.
      score += (LINE_SCORES[cleared] ?? 0) * level;
      level = Math.floor(lines / 10) + 1;
      dropInterval = dropIntervalFor(level);
    }
  }

  function ghostY(): number {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) enterGameOver();
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 1;
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * 2;
    current.y = gy;
    lockPiece();
  }

  // ── Partida ──
  function initGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = dropIntervalFor(1);
    dropAccum = 0;
    phase = "playing";
    gameOverNotified = false;
    next = randomPiece();
    spawn();
  }

  function enterGameOver() {
    phase = "gameover";
    clearInput();
    if (!gameOverNotified) {
      gameOverNotified = true;
      callbacks.onGameOver(score);
    }
  }

  // ── Input ──
  function clearInput() {
    held.clear();
    dasDir = 0;
    dasTimer = 0;
    downTimer = 0;
  }

  function canAct() {
    return !destroyed && !paused && phase === "playing";
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditableTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat && phase !== "gameover") callbacks.onPauseRequest();
      return;
    }

    if (!canAct()) return;

    if (GAME_KEYS.has(e.code)) e.preventDefault();
    // La auto-repetición la gestiona el DAS propio, no el sistema operativo.
    if (e.repeat) return;

    switch (e.code) {
      case "ArrowLeft":
      case "ArrowRight": {
        const dir = e.code === "ArrowLeft" ? -1 : 1;
        held.add(e.code);
        dasDir = dir; // manda la última pulsada
        dasTimer = 0;
        tryMove(dir);
        break;
      }
      case "ArrowDown":
        held.add(e.code);
        downTimer = 0;
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        hardDrop();
        break;
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    held.delete(e.code);
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      const releasedDir = e.code === "ArrowLeft" ? -1 : 1;
      if (dasDir === releasedDir) {
        const other = releasedDir === -1 ? "ArrowRight" : "ArrowLeft";
        dasDir = held.has(other) ? (releasedDir === -1 ? 1 : -1) : 0;
        dasTimer = 0;
      }
    } else if (e.code === "ArrowDown") {
      downTimer = 0;
    }
  }

  // ── Update ──
  function update(dt: number) {
    if (phase !== "playing") return;

    // DAS horizontal: espera DAS_DELAY y luego repite cada DAS_INTERVAL.
    if (dasDir !== 0) {
      dasTimer += dt;
      while (dasTimer >= DAS_DELAY && phase === "playing") {
        tryMove(dasDir);
        dasTimer -= DAS_INTERVAL;
      }
    }

    // DAS de la caída suave.
    if (held.has("ArrowDown")) {
      downTimer += dt;
      while (downTimer >= DAS_DELAY && phase === "playing") {
        softDrop();
        downTimer -= DAS_INTERVAL;
      }
    }
    if (phase !== "playing") return;

    // Gravedad: como en game.js, el acumulador vuelve a 0 al cumplirse.
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
    }
  }

  // ── Draw ──
  function drawBlock(px: number, py: number, size: number, type: number, alpha = 1, glow = true) {
    const color = COLORS[type];
    if (!color) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = GLOW;
    }
    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLOR_HIGHLIGHT;
    ctx.fillRect(px + 1, py + 1, size - 2, 4);
    ctx.restore();
  }

  function drawCell(col: number, row: number, type: number, alpha = 1, glow = true) {
    drawBlock(BOARD_X + col * BLOCK, BOARD_Y + row * BLOCK, BLOCK, type, alpha, glow);
  }

  function drawPiece(piece: Piece, y: number, alpha = 1, glow = true) {
    for (let r = 0; r < piece.shape.length; r++)
      for (let c = 0; c < piece.shape[r].length; c++)
        if (piece.shape[r][c] && y + r >= 0) drawCell(piece.x + c, y + r, piece.shape[r][c], alpha, glow);
  }

  function drawGrid() {
    ctx.save();
    ctx.strokeStyle = COLOR_GRID;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
      ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * BLOCK);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.strokeStyle = COLOR_GAME;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLOR_GAME;
    ctx.shadowBlur = GLOW;
    // El tablero ocupa todo el alto: los lados superior e inferior quedan fuera del mundo.
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 2, BOARD_W + 2, BOARD_H + 4);
    ctx.restore();
  }

  function drawStat(label: string, value: string, cx: number, y: number) {
    ctx.textAlign = "center";
    ctx.shadowColor = COLOR_GAME;
    ctx.fillStyle = COLOR_GAME;
    ctx.font = `14px ${hudFamily}`;
    ctx.fillText(label, cx, y);
    ctx.shadowColor = COLOR_HUD;
    ctx.fillStyle = COLOR_HUD;
    ctx.font = `28px ${hudFamily}`;
    ctx.fillText(value, cx, y + 36);
  }

  function drawHUD() {
    const leftX = BOARD_X / 2;
    const rightX = BOARD_X + BOARD_W + (W - BOARD_X - BOARD_W) / 2;

    ctx.save();
    ctx.shadowBlur = GLOW / 2;
    ctx.textBaseline = "alphabetic";
    drawStat("SCORE", score.toLocaleString("es-ES"), leftX, 90);
    drawStat("LÍNEAS", String(lines), leftX, 200);
    drawStat("NIVEL", String(level), leftX, 310);

    ctx.textAlign = "center";
    ctx.shadowColor = COLOR_GAME;
    ctx.fillStyle = COLOR_GAME;
    ctx.font = `14px ${hudFamily}`;
    ctx.fillText("SIGUIENTE", rightX, 90);
    ctx.restore();

    // Vista previa: caja de 4×4 celdas de 30 px, centrada como drawNext() de game.js.
    const box = 4 * BLOCK;
    const boxX = rightX - box / 2;
    const boxY = 110;
    ctx.save();
    ctx.strokeStyle = "rgba(255,0,110,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, box - 1, box - 1);
    ctx.restore();

    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) drawBlock(boxX + (offX + c) * BLOCK, boxY + (offY + r) * BLOCK, BLOCK, shape[r][c]);
  }

  function draw() {
    syncResolution();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    drawGrid();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (board[r][c]) drawCell(c, r, board[r][c]);

    if (phase === "playing") drawPiece(current, ghostY(), GHOST_ALPHA, false);
    drawPiece(current, current.y);

    drawBoardFrame();
    drawHUD();
  }

  // ── Bucle ──
  function loop(ts: number) {
    rafId = null;
    if (destroyed || paused) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (destroyed || paused || rafId !== null) return;
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // ── Arranque ──
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  initGame();
  draw();
  startLoop();

  return {
    pause() {
      if (destroyed || paused) return;
      paused = true;
      stopLoop();
      clearInput();
    },

    resume() {
      if (destroyed || !paused) return;
      paused = false;
      clearInput();
      startLoop();
    },

    restart() {
      if (destroyed) return;
      clearInput();
      initGame();
      lastTime = null;
      draw();
      startLoop();
    },

    end() {
      if (destroyed) return;
      enterGameOver();
      draw();
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      clearInput();
    },
  };
}
