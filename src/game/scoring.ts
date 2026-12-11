import type { PlayerId, PlayerState, RankedPlayer } from './types';

export const MAX_ROUND1_SCORE = 1200;
export const MAX_ROUND2_SCORE = 1000;
export const MAX_ROUND3_SCORE = 1000;
export const MAX_ROUND_SCORE = MAX_ROUND2_SCORE;

export const POINTS_PER_PUZZLE_CELL = 100;
export const CORRECT_POINTS = 100;
export const ROUND2_WRONG_PENALTY = 50;
export const ROUND2_MAX_WRONG = 2;

export const ROUND1_DURATION_SECONDS = 15 * 60;
export const ROUND1_QUESTION_SECONDS = 60;
export const ROUND3_DURATION_SECONDS = 15 * 60;

export function getMaxScoreForRound(round: 1 | 2 | 3): number {
  if (round === 1) return MAX_ROUND1_SCORE;
  if (round === 2) return MAX_ROUND2_SCORE;
  return MAX_ROUND3_SCORE;
}

export function getPuzzlePiecePoints(cellCount: number): number {
  return Math.max(0, Math.round(cellCount)) * POINTS_PER_PUZZLE_CELL;
}

export function createInitialPlayers(names?: Partial<Record<PlayerId, string>>): PlayerState[] {
  return (['A', 'B', 'C'] as PlayerId[]).map((id) => {
    const fallback = `Peserta ${id}`;
    const trimmed = names?.[id]?.trim();
    return {
      id,
      name: trimmed && trimmed.length > 0 ? trimmed.slice(0, 18) : fallback,
      round1: 0,
      round2: 0,
      round3: 0,
      correctCounts: {
        round1: 0,
        round2: 0,
        round3: 0,
      },
      finishedPuzzleFirst: false,
    };
  });
}

/**
 * Applies a score change to a specific round.
 * - Round 1: +100 per puzzle cell (pass `rewardPoints`), capped at 1200, no wrong penalty.
 * - Round 2: +100 correct (capped at 1000), -50 wrong penalty (ONLY in Round 2).
 * - Round 3: +100 correct (capped at 1000), no wrong penalty.
 */
export function applyRoundDelta(
  currentRoundScore: number,
  round: 1 | 2 | 3,
  isCorrect: boolean,
  rewardPoints: number = CORRECT_POINTS
): { nextScore: number; appliedDelta: number } {
  const maxScore = getMaxScoreForRound(round);
  if (isCorrect) {
    const gain = Math.max(0, Math.round(rewardPoints));
    const nextScore = Math.min(maxScore, currentRoundScore + gain);
    return { nextScore, appliedDelta: nextScore - currentRoundScore };
  }
  if (round === 2) {
    const nextScore = currentRoundScore - ROUND2_WRONG_PENALTY;
    return { nextScore, appliedDelta: -ROUND2_WRONG_PENALTY };
  }
  return { nextScore: currentRoundScore, appliedDelta: 0 };
}

export function getPlayerTotal(player: PlayerState): number {
  return player.round1 + player.round2 + player.round3;
}

export function rankPlayers(players: PlayerState[]): RankedPlayer[] {
  const sorted = [...players].sort((a, b) => {
    const diffTotal = getPlayerTotal(b) - getPlayerTotal(a);
    if (diffTotal !== 0) return diffTotal;
    const diffR3 = b.round3 - a.round3;
    if (diffR3 !== 0) return diffR3;
    const diffR2 = b.round2 - a.round2;
    if (diffR2 !== 0) return diffR2;
    if (a.finishedPuzzleFirst !== b.finishedPuzzleFirst) {
      return a.finishedPuzzleFirst ? -1 : 1;
    }
    return a.id.localeCompare(b.id);
  });

  return sorted.map((p, index) => ({
    ...p,
    total: getPlayerTotal(p),
    rank: (index + 1) as 1 | 2 | 3,
  }));
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
