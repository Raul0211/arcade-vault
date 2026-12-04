/**
 * Niveles de BLOQUE BUSTER, idénticos a references/started-games/04-arkanoid/levels.js.
 * Solo datos: se calculan una vez al cargar el módulo, sin efectos.
 */
export type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

export interface LevelBlock {
  col: number;
  row: number;
  color: BlockColor;
}

export interface LevelDef {
  /** Multiplicador de la velocidad base de la pelota. */
  speed: number;
  blocks: readonly LevelBlock[];
}

const COLS = 10;
const ROWS = 6;

function buildLevels(): LevelDef[] {
  const rowColors1: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
  const rowColors2: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
  const rowColors4: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];

  // 1. Muro completo.
  const l1: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) l1.push({ col, row, color: rowColors1[row] });

  // 2. Pirámide.
  const pyStart = [4, 3, 2, 1, 0, 0];
  const pyEnd = [5, 6, 7, 8, 9, 9];
  const l2: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let col = pyStart[row]; col <= pyEnd[row]; col++) l2.push({ col, row, color: rowColors2[row] });

  // 3. Ajedrez.
  const l3: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++)
      if ((col + row) % 2 === 0) l3.push({ col, row, color: row < 3 ? "yellow" : "magenta" });

  // 4. Muro con huecos.
  const gaps4 = [
    [2, 5, 8],
    [0, 4, 7, 9],
    [1, 3, 6],
    [2, 5, 8, 9],
    [0, 4, 7],
    [1, 3, 6, 9],
  ];
  const l4: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) if (!gaps4[row].includes(col)) l4.push({ col, row, color: rowColors4[row] });

  // 5. Marco con cruz.
  const l5: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (isFrame || isCross) l5.push({ col, row, color: isCross && !isFrame ? "hotpink" : "cyan" });
    }

  return [
    { speed: 1.0, blocks: l1 },
    { speed: 1.1, blocks: l2 },
    { speed: 1.21, blocks: l3 },
    { speed: 1.33, blocks: l4 },
    { speed: 1.46, blocks: l5 },
  ];
}

export const LEVELS: readonly LevelDef[] = Object.freeze(buildLevels());
