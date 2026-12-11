import type { AdaptivePiece, Difficulty, GridCoord, PuzzleBoard } from './types';

export const PUZZLE_ROWS = 3;
export const PUZZLE_COLS = 4;
export const PUZZLE_TOTAL_CELLS = PUZZLE_ROWS * PUZZLE_COLS;

const DIRS: GridCoord[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

export function createEmptyBoard(): PuzzleBoard {
  return Array.from({ length: PUZZLE_ROWS }, () =>
    Array.from({ length: PUZZLE_COLS }, () => null)
  );
}

export function countFilledCells(board: PuzzleBoard): number {
  let count = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] !== null) count++;
    }
  }
  return count;
}

export function isBoardComplete(board: PuzzleBoard): boolean {
  return countFilledCells(board) >= PUZZLE_TOTAL_CELLS;
}

export function getConnectedComponents(board: PuzzleBoard): GridCoord[][] {
  const rows = board.length;
  const cols = board[0].length;
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const components: GridCoord[][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c] !== null || visited[r][c]) continue;
      const queue: GridCoord[] = [{ r, c }];
      visited[r][c] = true;
      const comp: GridCoord[] = [];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        comp.push(cur);
        for (const d of DIRS) {
          const nr = cur.r + d.r;
          const nc = cur.c + d.c;
          if (
            nr >= 0 &&
            nr < rows &&
            nc >= 0 &&
            nc < cols &&
            board[nr][nc] === null &&
            !visited[nr][nc]
          ) {
            visited[nr][nc] = true;
            queue.push({ r: nr, c: nc });
          }
        }
      }
      components.push(comp);
    }
  }

  return components.sort((a, b) => b.length - a.length);
}

function normalizeShape(coords: GridCoord[]): {
  shape: GridCoord[];
  rows: number;
  cols: number;
  key: string;
} {
  const minR = Math.min(...coords.map((p) => p.r));
  const minC = Math.min(...coords.map((p) => p.c));
  const shape = coords
    .map((p) => ({ r: p.r - minR, c: p.c - minC }))
    .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.c - b.c));
  const rows = Math.max(...shape.map((p) => p.r)) + 1;
  const cols = Math.max(...shape.map((p) => p.c)) + 1;
  const key = shape.map((p) => `${p.r},${p.c}`).join(';');
  return { shape, rows, cols, key };
}

export function findValidPlacements(board: PuzzleBoard, shape: GridCoord[]): GridCoord[][] {
  const rows = board.length;
  const cols = board[0].length;
  const placements: GridCoord[][] = [];
  const maxR = Math.max(...shape.map((p) => p.r));
  const maxC = Math.max(...shape.map((p) => p.c));

  for (let r = 0; r <= rows - 1 - maxR; r++) {
    for (let c = 0; c <= cols - 1 - maxC; c++) {
      let fits = true;
      const abs: GridCoord[] = [];
      for (const cell of shape) {
        const tr = r + cell.r;
        const tc = c + cell.c;
        if (board[tr][tc] !== null) {
          fits = false;
          break;
        }
        abs.push({ r: tr, c: tc });
      }
      if (fits) {
        placements.push(abs);
      }
    }
  }

  return placements;
}

function scorePlacement(board: PuzzleBoard, placement: GridCoord[]): number {
  const copy = applyPieceToBoard(board, placement, '__sim__');
  const comps = getConnectedComponents(copy);
  const isolatedSingles = comps.filter((c) => c.length === 1).length;
  // Prefer placements touching borders/filled neighbors and leaving fewer fragmented islands
  let adjacentEdges = 0;
  for (const { r, c } of placement) {
    for (const d of DIRS) {
      const nr = r + d.r;
      const nc = c + d.c;
      if (
        nr < 0 ||
        nr >= board.length ||
        nc < 0 ||
        nc >= board[0].length ||
        board[nr][nc] !== null
      ) {
        adjacentEdges++;
      }
    }
  }
  return adjacentEdges * 3 - comps.length * 4 - isolatedSingles * 5;
}

function collectShapesOfSize(board: PuzzleBoard, size: number): GridCoord[][] {
  const rows = board.length;
  const cols = board[0].length;
  const seen = new Set<string>();
  const results: GridCoord[][] = [];

  if (size <= 0) return results;

  const emptyCells: GridCoord[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c] === null) emptyCells.push({ r, c });
    }
  }

  if (size === 1) {
    return emptyCells.length > 0 ? [[{ r: 0, c: 0 }]] : [];
  }

  const keyOf = (p: GridCoord) => `${p.r},${p.c}`;

  function dfs(current: GridCoord[], currentSet: Set<string>) {
    if (results.length >= 24) return;
    if (current.length === size) {
      const norm = normalizeShape(current);
      if (!seen.has(norm.key)) {
        seen.add(norm.key);
        results.push(norm.shape);
      }
      return;
    }
    const frontier = new Map<string, GridCoord>();
    for (const p of current) {
      for (const d of DIRS) {
        const nr = p.r + d.r;
        const nc = p.c + d.c;
        const k = `${nr},${nc}`;
        if (
          nr >= 0 &&
          nr < rows &&
          nc >= 0 &&
          nc < cols &&
          board[nr][nc] === null &&
          !currentSet.has(k)
        ) {
          frontier.set(k, { r: nr, c: nc });
        }
      }
    }
    for (const next of frontier.values()) {
      const k = keyOf(next);
      currentSet.add(k);
      current.push(next);
      dfs(current, currentSet);
      current.pop();
      currentSet.delete(k);
    }
  }

  for (const start of emptyCells) {
    const s = new Set<string>([keyOf(start)]);
    dfs([start], s);
    if (results.length >= 24) break;
  }

  return results;
}

/**
 * Dynamically generates up to 3 adaptive puzzle piece options that are
 * guaranteed to fit the player's currently remaining empty board spaces.
 * Larger area = harder question.
 */
export function generateAdaptivePieces(
  board: PuzzleBoard,
  rng: () => number = Math.random
): AdaptivePiece[] {
  const components = getConnectedComponents(board);
  if (components.length === 0) return [];
  const maxContiguous = components[0].length;

  const desiredSpecs: { difficulty: Difficulty; label: string; targetSizes: number[] }[] = [
    { difficulty: 'easy', label: 'Potongan Kecil', targetSizes: [1] },
    { difficulty: 'medium', label: 'Potongan Sedang', targetSizes: [2] },
    { difficulty: 'hard', label: 'Potongan Besar', targetSizes: [4, 3] },
  ];

  const pieces: AdaptivePiece[] = [];
  const usedKeys = new Set<string>();

  for (const spec of desiredSpecs) {
    let chosenSize = spec.targetSizes.find((s) => s <= maxContiguous);
    // If remaining gap is exactly 3 cells, keep medium at 2 and hard at 3.
    // If remaining gap is <= 2, adapt smoothly without duplicating identical shapes.
    if (chosenSize === undefined) continue;

    const candidates = collectShapesOfSize(board, chosenSize);
    const freshCandidates = candidates.filter((shape) => {
      const { key } = normalizeShape(shape);
      return !usedKeys.has(key);
    });
    if (freshCandidates.length === 0) continue;

    // Prefer interesting varied shapes (e.g. L/T/2x2 over plain bars when available for size 4)
    const idx = Math.floor(rng() * freshCandidates.length);
    const pickedShape = freshCandidates[idx];
    const norm = normalizeShape(pickedShape);
    usedKeys.add(norm.key);

    const placements = findValidPlacements(board, norm.shape).sort(
      (a, b) => scorePlacement(board, b) - scorePlacement(board, a)
    );
    if (placements.length === 0) continue;

    pieces.push({
      id: `${spec.difficulty}-${norm.key}-${Math.floor(rng() * 10000)}`,
      difficulty: spec.difficulty,
      label: spec.label,
      shape: norm.shape,
      cells: placements[0],
      rows: norm.rows,
      cols: norm.cols,
      placements,
    });
  }

  return pieces;
}

export function applyPieceToBoard(
  board: PuzzleBoard,
  cells: GridCoord[],
  pieceId: string
): PuzzleBoard {
  const next = board.map((row) => [...row]);
  for (const { r, c } of cells) {
    if (r >= 0 && r < next.length && c >= 0 && c < next[0].length) {
      next[r][c] = pieceId;
    }
  }
  return next;
}
