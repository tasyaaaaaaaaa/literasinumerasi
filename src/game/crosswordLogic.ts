import type { ClueProgress, CrosswordCellMeta, CrosswordClue, PlayerId } from './types';
import { ROUND2_MAX_WRONG } from './scoring';

export const CROSSWORD_SIZE = 11;

export function buildCrosswordGrid(
  clues: CrosswordClue[],
  size = CROSSWORD_SIZE
): CrosswordCellMeta[][] {
  const grid: CrosswordCellMeta[][] = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => ({
      row,
      col,
      letter: null,
      number: null,
      clueIds: [],
    }))
  );

  for (const clue of clues) {
    const word = clue.answer.toUpperCase();
    for (let i = 0; i < word.length; i++) {
      const r = clue.direction === 'down' ? clue.row + i : clue.row;
      const c = clue.direction === 'across' ? clue.col + i : clue.col;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const cell = grid[r][c];
      cell.letter = word[i];
      if (!cell.clueIds.includes(clue.id)) {
        cell.clueIds.push(clue.id);
      }
      if (i === 0 && cell.number === null) {
        cell.number = clue.number;
      }
    }
  }

  return grid;
}

/**
 * Validates crossword structural correctness:
 * - No out-of-bounds letters
 * - Matching letters on every intersection
 * - Every orthogonal contiguous run of length >= 2 matches a defined clue
 * - All filled cells form a single connected component
 */
export function validateCrosswordDefinition(
  clues: CrosswordClue[],
  size = CROSSWORD_SIZE
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const letters: (string | null)[][] = Array.from({ length: size }, () =>
    Array(size).fill(null)
  );

  const clueSignatures = new Set<string>();

  for (const clue of clues) {
    const word = clue.answer.toUpperCase();
    clueSignatures.add(`${clue.direction}:${clue.row},${clue.col}:${word.length}`);
    for (let i = 0; i < word.length; i++) {
      const r = clue.direction === 'down' ? clue.row + i : clue.row;
      const c = clue.direction === 'across' ? clue.col + i : clue.col;
      if (r < 0 || r >= size || c < 0 || c >= size) {
        errors.push(`Clue ${clue.id} out of bounds at (${r},${c})`);
        continue;
      }
      const existing = letters[r][c];
      if (existing !== null && existing !== word[i]) {
        errors.push(`Conflict at (${r},${c}): '${existing}' vs '${word[i]}' (${clue.id})`);
      }
      letters[r][c] = word[i];
    }
  }

  // Check horizontal runs
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (letters[r][c] !== null) {
        const start = c;
        while (c < size && letters[r][c] !== null) c++;
        const len = c - start;
        if (len >= 2 && !clueSignatures.has(`across:${r},${start}:${len}`)) {
          errors.push(`Unexpected across run at (${r},${start}) length ${len}`);
        }
      } else {
        c++;
      }
    }
  }

  // Check vertical runs
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      if (letters[r][c] !== null) {
        const start = r;
        while (r < size && letters[r][c] !== null) r++;
        const len = r - start;
        if (len >= 2 && !clueSignatures.has(`down:${start},${c}:${len}`)) {
          errors.push(`Unexpected down run at (${start},${c}) length ${len}`);
        }
      } else {
        r++;
      }
    }
  }

  // Check single connected component
  let startCell: [number, number] | null = null;
  let totalFilled = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (letters[r][c] !== null) {
        totalFilled++;
        if (!startCell) startCell = [r, c];
      }
    }
  }

  if (startCell) {
    const visited = new Set<string>([`${startCell[0]},${startCell[1]}`]);
    const queue: [number, number][] = [startCell];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = cr + dr;
        const nc = cc + dc;
        const k = `${nr},${nc}`;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && letters[nr][nc] !== null && !visited.has(k)) {
          visited.add(k);
          queue.push([nr, nc]);
        }
      }
    }
    if (visited.size !== totalFilled) {
      errors.push(`Grid is disconnected: reached ${visited.size} of ${totalFilled} filled cells`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function createInitialCrosswordState(
  clues: CrosswordClue[]
): Record<string, ClueProgress> {
  const progress: Record<string, ClueProgress> = {};
  for (const clue of clues) {
    progress[clue.id] = {
      status: 'open',
      wrongAttempts: 0,
      solvedBy: null,
    };
  }
  return progress;
}

export function normalizeAnswer(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '');
}

export function getClueCoords(clue: CrosswordClue): { r: number; c: number; index: number }[] {
  const coords: { r: number; c: number; index: number }[] = [];
  for (let i = 0; i < clue.answer.length; i++) {
    coords.push({
      r: clue.direction === 'down' ? clue.row + i : clue.row,
      c: clue.direction === 'across' ? clue.col + i : clue.col,
      index: i,
    });
  }
  return coords;
}

export function isCellRevealed(
  cell: CrosswordCellMeta,
  progress: Record<string, ClueProgress>
): { revealed: boolean; burnedOnly: boolean; owner: PlayerId | null } {
  let hasSolved = false;
  let hasBurned = false;
  let owner: PlayerId | null = null;
  for (const id of cell.clueIds) {
    const p = progress[id];
    if (!p) continue;
    if (p.status === 'solved') {
      hasSolved = true;
      owner = p.solvedBy;
    } else if (p.status === 'burned') {
      hasBurned = true;
    }
  }
  return {
    revealed: hasSolved || hasBurned,
    burnedOnly: !hasSolved && hasBurned,
    owner,
  };
}

export function submitCrosswordAttempt(
  clue: CrosswordClue,
  current: ClueProgress,
  playerId: PlayerId,
  rawAnswer: string
): {
  nextProgress: ClueProgress;
  outcome: 'correct' | 'wrong' | 'burned' | 'ignored';
} {
  if (current.status !== 'open') {
    return { nextProgress: current, outcome: 'ignored' };
  }

  const guess = normalizeAnswer(rawAnswer);
  if (guess.length === 0) {
    return { nextProgress: current, outcome: 'ignored' };
  }

  if (guess === normalizeAnswer(clue.answer)) {
    return {
      nextProgress: {
        status: 'solved',
        wrongAttempts: current.wrongAttempts,
        solvedBy: playerId,
      },
      outcome: 'correct',
    };
  }

  const nextWrong = current.wrongAttempts + 1;
  if (nextWrong >= ROUND2_MAX_WRONG) {
    return {
      nextProgress: {
        status: 'burned',
        wrongAttempts: nextWrong,
        solvedBy: null,
      },
      outcome: 'burned',
    };
  }

  return {
    nextProgress: {
      status: 'open',
      wrongAttempts: nextWrong,
      solvedBy: null,
    },
    outcome: 'wrong',
  };
}

export function isCrosswordComplete(progress: Record<string, ClueProgress>): boolean {
  const values = Object.values(progress);
  return values.length > 0 && values.every((p) => p.status !== 'open');
}
