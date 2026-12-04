/**
 * Motor de BLOQUE BUSTER, portado de references/started-games/04-arkanoid/game.js.
 *
 * Sin React y sin globales: todo el estado mutable vive dentro de la instancia
 * que devuelve createBreakoutEngine(). La pala, la pelota, los rebotes, la
 * puntuación, las vidas y los niveles son los de game.js y levels.js. Cambian
 * el dibujo (primitivas neón en lugar del spritesheet), el HUD, la escala
 * HiDPI, la física en subpasos y el fin de partida, que se notifica con
 * onGameOver en lugar de los overlays. Sin sonido ni selector de nivel.
 */
import { LEVELS, type BlockColor } from "./levels";
import type { BreakoutCallbacks, BreakoutEngine, BreakoutPhase } from "./types";

export const WORLD_W = 800;
export const WORLD_H = 600;

const W = WORLD_W;
const H = WORLD_H;

// ── Reglas (valores de game.js) ──────────────────────────────────────────────
const PADDLE_SPEED = 400; // px/s
const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const PADDLE_TOLERANCE = 8; // margen bajo la pala para el rebote, como en game.js
const BALL_SIZE = 16;
const BASE_BALL_VX = 200; // px/s, × LEVELS[n].speed
const BASE_BALL_VY = -300;
const BLOCK_COLS = 10;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_ORIGIN_X = (W - BLOCK_COLS * BLOCK_W) / 2; // 80
const BLOCKS_ORIGIN_Y = 80;
const BLOCK_SCORE = 10;
const START_LIVES = 3;
const EXPLOSION_DURATION = 0.15; // s
const MAX_SUBSTEP = 1 / 120; // s
const LAST_LEVEL = LEVELS.length;

// ── Colores (tema neón) ──────────────────────────────────────────────────────
const BLOCK_COLORS: Record<BlockColor, string> = {
  red: "#ff3b3b",
  yellow: "#f5ff00",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  hotpink: "#ff4fa0",
  green: "#00ff88",
  gray: "#8a8fa8",
};
const COLOR_GAME = "#00f5ff"; // cian: pala, glow de la pelota y etiquetas del HUD
const COLOR_HUD = "#ffffff";
const COLOR_HIGHLIGHT = "rgba(255,255,255,0.18)";
const GLOW = 8;
const PADDLE_GLOW = 18;
const BLOCK_GAP = 1; // 1 px por lado: 2 px entre bloques vecinos
const EXPLOSION_GROW = 10; // px que crece el destello por lado

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Ball extends Rect {
  vx: number;
  vy: number;
}

interface Block extends Rect {
  color: BlockColor;
  alive: boolean;
}

interface Explosion extends Rect {
  color: BlockColor;
  elapsed: number;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function clampPaddleX(x: number): number {
  return Math.max(0, Math.min(W - PADDLE_W, x));
}

export function createBreakoutEngine(canvas: HTMLCanvasElement, callbacks: BreakoutCallbacks): BreakoutEngine {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // Fuente del HUD: la familia resuelta del canvas (next/font genera nombres).
  const resolvedFamily = getComputedStyle(canvas).fontFamily;
  const hudFamily = resolvedFamily ? `${resolvedFamily}, monospace` : "monospace";

  // ── Estado de la instancia ──
  const paddle: Rect = { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
  const ball: Ball = { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let phase: BreakoutPhase = "playing";
  let gameOverNotified = false;

  const keys = { left: false, right: false };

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
  function initPaddle() {
    paddle.x = (W - PADDLE_W) / 2;
  }

  /** Pelota sobre el centro de la pala, saliendo hacia arriba a la derecha con la velocidad del nivel. */
  function initBall() {
    const speed = LEVELS[level - 1].speed;
    ball.x = paddle.x + (PADDLE_W - BALL_SIZE) / 2;
    ball.y = PADDLE_Y - BALL_SIZE;
    ball.vx = BASE_BALL_VX * speed;
    ball.vy = BASE_BALL_VY * speed;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = LEVELS[n - 1].blocks.map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      w: BLOCK_W,
      h: BLOCK_H,
      color: b.color,
      alive: true,
    }));
    explosions = [];
    initBall();
  }

  function collideAABB(block: Rect): boolean {
    return (
      ball.x < block.x + block.w &&
      ball.x + ball.w > block.x &&
      ball.y < block.y + block.h &&
      ball.y + ball.h > block.y
    );
  }

  // ── Partida ──
  function initGame() {
    score = 0;
    lives = START_LIVES;
    phase = "playing";
    gameOverNotified = false;
    initPaddle();
    loadLevel(1);
  }

  /** Única salida de la partida: perder, ganar o end(). Notifica una sola vez. */
  function enterGameOver(nextPhase: Exclude<BreakoutPhase, "playing">) {
    if (phase === "playing") phase = nextPhase;
    clearInput();
    if (!gameOverNotified) {
      gameOverNotified = true;
      callbacks.onGameOver(score);
    }
  }

  // ── Input ──
  function clearInput() {
    keys.left = false;
    keys.right = false;
  }

  function canAct() {
    return !destroyed && !paused && phase === "playing";
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isEditableTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat && phase === "playing") callbacks.onPauseRequest();
      return;
    }

    if (!canAct()) return;

    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "ArrowLeft") keys.left = true;
    else if (e.code === "ArrowRight") keys.right = true;
  }

  function onKeyUp(e: KeyboardEvent) {
    if (e.code === "ArrowLeft") keys.left = false;
    else if (e.code === "ArrowRight") keys.right = false;
  }

  function onMouseMove(e: MouseEvent) {
    if (!canAct()) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mouseX = ((e.clientX - rect.left) * W) / rect.width;
    paddle.x = clampPaddleX(mouseX - PADDLE_W / 2);
  }

  // ── Update ──
  /** Un subpaso de física con las reglas de game.js. */
  function step(h: number) {
    // Pala
    if (keys.left) paddle.x = clampPaddleX(paddle.x - PADDLE_SPEED * h);
    if (keys.right) paddle.x = clampPaddleX(paddle.x + PADDLE_SPEED * h);

    // Movimiento de la pelota
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;

    // Rebotes en paredes (izquierda, derecha y arriba)
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    // Rebote en la pala: el ángulo no cambia, como en game.js
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + PADDLE_TOLERANCE
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
    }

    // Bloques: uno por subpaso
    for (const block of blocks) {
      if (!block.alive || !collideAABB(block)) continue;
      block.alive = false;
      explosions.push({ x: block.x, y: block.y, w: block.w, h: block.h, color: block.color, elapsed: 0 });
      score += BLOCK_SCORE;
      ball.vy = -ball.vy;
      if (blocks.every((b) => !b.alive)) {
        if (level < LAST_LEVEL) loadLevel(level + 1);
        else enterGameOver("win");
      }
      break;
    }
    if (phase !== "playing") return;

    // Pelota perdida
    if (ball.y > H) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        enterGameOver("gameover");
      } else {
        initBall();
      }
    }
  }

  function update(dt: number) {
    // Las explosiones terminan de desvanecerse aunque la partida haya acabado.
    for (const exp of explosions) exp.elapsed += dt;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

    if (phase !== "playing") return;
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
    const h = dt / steps;
    for (let i = 0; i < steps && phase === "playing"; i++) step(h);
  }

  // ── Draw ──
  function drawBlock(block: Block) {
    const color = BLOCK_COLORS[block.color];
    const x = block.x + BLOCK_GAP;
    const y = block.y + BLOCK_GAP;
    const w = block.w - BLOCK_GAP * 2;
    const h = block.h - BLOCK_GAP * 2;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = COLOR_HIGHLIGHT;
    ctx.fillRect(x + 1, y + 1, w - 2, 3);
    ctx.restore();
  }

  function drawExplosion(exp: Explosion) {
    const color = BLOCK_COLORS[exp.color];
    const t = Math.min(exp.elapsed / EXPLOSION_DURATION, 1);
    const grow = EXPLOSION_GROW * t;
    const alpha = 1 - t;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW * 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(exp.x - grow, exp.y - grow, exp.w + grow * 2, exp.h + grow * 2);
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = color;
    ctx.fillRect(exp.x, exp.y, exp.w, exp.h);
    ctx.restore();
  }

  function drawPaddle() {
    ctx.save();
    ctx.shadowColor = COLOR_GAME;
    ctx.shadowBlur = PADDLE_GLOW;
    ctx.fillStyle = COLOR_GAME;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, paddle.h / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLOR_HIGHLIGHT;
    ctx.beginPath();
    ctx.roundRect(paddle.x + 4, paddle.y + 2, paddle.w - 8, 3, 1.5);
    ctx.fill();
    ctx.restore();
  }

  function drawBallAt(x: number, y: number, size: number) {
    ctx.save();
    ctx.shadowColor = COLOR_GAME;
    ctx.shadowBlur = GLOW * 1.5;
    ctx.fillStyle = COLOR_HUD;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Etiqueta en cian seguida del valor en blanco, empezando en x. Devuelve el ancho total. */
  function drawLabelValue(label: string, value: string, x: number, y: number): number {
    ctx.textAlign = "left";
    ctx.shadowColor = COLOR_GAME;
    ctx.fillStyle = COLOR_GAME;
    ctx.fillText(label, x, y);
    const labelW = ctx.measureText(label).width + 10;
    ctx.shadowColor = COLOR_HUD;
    ctx.fillStyle = COLOR_HUD;
    ctx.fillText(value, x + labelW, y);
    return labelW + ctx.measureText(value).width;
  }

  function drawHUD() {
    ctx.save();
    ctx.shadowBlur = GLOW / 2;
    ctx.textBaseline = "top";
    ctx.font = `18px ${hudFamily}`;

    drawLabelValue("SCORE", score.toLocaleString("es-ES"), 10, 10);

    const levelValue = `${level}/${LAST_LEVEL}`;
    const levelW = ctx.measureText("NIVEL").width + 10 + ctx.measureText(levelValue).width;
    drawLabelValue("NIVEL", levelValue, W / 2 - levelW / 2, 10);
    ctx.restore();

    // Vidas: pelotas de 16 px separadas 4 px, alineadas a la derecha (como game.js).
    const lifeSize = 16;
    const lifeSpacing = 4;
    for (let i = 0; i < lives; i++) {
      const bx = W - 10 - (lives - i) * (lifeSize + lifeSpacing);
      drawBallAt(bx, 10, lifeSize);
    }
  }

  function draw() {
    syncResolution();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    for (const block of blocks) if (block.alive) drawBlock(block);
    for (const exp of explosions) drawExplosion(exp);
    drawPaddle();
    drawBallAt(ball.x, ball.y, BALL_SIZE);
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
  canvas.addEventListener("mousemove", onMouseMove);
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
      enterGameOver("gameover");
      draw();
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      clearInput();
    },
  };
}
