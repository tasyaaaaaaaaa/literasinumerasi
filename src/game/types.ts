export type PlayerId = 'A' | 'B' | 'C';

export type GamePhase =
  | 'title'
  | 'round1'
  | 'summary1'
  | 'round2'
  | 'summary2'
  | 'round3'
  | 'final';

export interface PlayerState {
  id: PlayerId;
  name: string;
  round1: number;
  round2: number;
  round3: number;
  correctCounts: {
    round1: number;
    round2: number;
    round3: number;
  };
  finishedPuzzleFirst: boolean;
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionKind = 'pg' | 'bs';

export interface NumeracyQuestion {
  id: string;
  difficulty: Difficulty;
  kind: QuestionKind;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GridCoord {
  r: number;
  c: number;
}

/** 4 columns x 3 rows = 12 cells. Each cell is either null (empty) or piece group id string. */
export type PuzzleBoard = (string | null)[][];

export interface AdaptivePiece {
  id: string;
  difficulty: Difficulty;
  label: string;
  /** Relative normalized coordinates with min r = 0, min c = 0 */
  shape: GridCoord[];
  /** Absolute coordinates currently targeted on the player's board */
  cells: GridCoord[];
  /** Bounding size for compact SVG preview */
  rows: number;
  cols: number;
  /** All valid board placement options for this exact shape */
  placements: GridCoord[][];
}

export type ClueDirection = 'across' | 'down';

export interface CrosswordClue {
  id: string;
  number: number;
  direction: ClueDirection;
  row: number;
  col: number;
  answer: string;
  clue: string;
  topic: string;
}

export type ClueStatus = 'open' | 'solved' | 'burned';

export interface ClueProgress {
  status: ClueStatus;
  wrongAttempts: number;
  solvedBy: PlayerId | null;
}

export interface CrosswordCellMeta {
  row: number;
  col: number;
  letter: string | null;
  number: number | null;
  clueIds: string[];
}

export interface SpaceTarget {
  id: number;
  slot: 0 | 1 | 2;
  value: number;
  spawnedAt: number;
}

export interface ShotFeedback {
  playerId: PlayerId;
  expression: string;
  computed: number | null;
  target: number;
  outcome: 'hit' | 'miss' | 'invalid';
  message: string;
  timestamp: number;
}

export interface RankedPlayer extends PlayerState {
  total: number;
  rank: 1 | 2 | 3;
}
