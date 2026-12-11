import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRoundDelta,
  createInitialPlayers,
  formatTimer,
  getPlayerTotal,
  getPuzzlePiecePoints,
  MAX_ROUND1_SCORE,
  MAX_ROUND2_SCORE,
  rankPlayers,
  ROUND1_DURATION_SECONDS,
  ROUND1_QUESTION_SECONDS,
  ROUND3_DURATION_SECONDS,
} from './scoring';
import {
  applyPieceToBoard,
  countFilledCells,
  createEmptyBoard,
  generateAdaptivePieces,
  isBoardComplete,
  PUZZLE_TOTAL_CELLS,
} from './puzzleLogic';
import {
  buildCrosswordGrid,
  createInitialCrosswordState,
  isCellRevealed,
  isCrosswordComplete,
  submitCrosswordAttempt,
  validateCrosswordDefinition,
} from './crosswordLogic';
import { evaluateMathExpression, evaluateSpaceShot, pickNextTarget } from './mathParser';
import { CROSSWORD_CLUES, PUZZLE_QUESTIONS } from './questions';

test('round 1 awards 100 points per puzzle cell up to 1200 with no wrong penalty', () => {
  assert.equal(getPuzzlePiecePoints(1), 100);
  assert.equal(getPuzzlePiecePoints(2), 200);
  assert.equal(getPuzzlePiecePoints(3), 300);
  assert.equal(getPuzzlePiecePoints(4), 400);

  assert.deepEqual(applyRoundDelta(0, 1, true, getPuzzlePiecePoints(4)), {
    nextScore: 400,
    appliedDelta: 400,
  });
  assert.deepEqual(applyRoundDelta(1000, 1, true, getPuzzlePiecePoints(4)), {
    nextScore: MAX_ROUND1_SCORE,
    appliedDelta: 200,
  });
  assert.deepEqual(applyRoundDelta(400, 1, false, getPuzzlePiecePoints(4)), {
    nextScore: 400,
    appliedDelta: 0,
  });

  // Round 1 & 3 are 15 minutes (900s), per-question timer is 1 minute (60s)
  assert.equal(ROUND1_DURATION_SECONDS, 900);
  assert.equal(ROUND1_QUESTION_SECONDS, 60);
  assert.equal(ROUND3_DURATION_SECONDS, 900);
  assert.equal(formatTimer(ROUND1_DURATION_SECONDS), '15:00');
  assert.equal(formatTimer(ROUND1_QUESTION_SECONDS), '01:00');
});

test('round 2 and 3 cap at 1000 and -50 wrong penalty applies ONLY in round 2', () => {
  assert.deepEqual(applyRoundDelta(950, 2, true), {
    nextScore: MAX_ROUND2_SCORE,
    appliedDelta: 50,
  });
  assert.deepEqual(applyRoundDelta(200, 2, false), { nextScore: 150, appliedDelta: -50 });
  assert.deepEqual(applyRoundDelta(0, 2, false), { nextScore: -50, appliedDelta: -50 });

  assert.deepEqual(applyRoundDelta(400, 3, false), { nextScore: 400, appliedDelta: 0 });
  assert.deepEqual(applyRoundDelta(1000, 3, true), { nextScore: 1000, appliedDelta: 0 });
});

test('ranking sorts players by cumulative total with deterministic tie breaks', () => {
  const players = createInitialPlayers({ A: 'Ani', B: 'Budi', C: 'Citra' });
  players[0].round1 = 300;
  players[0].round2 = 200;
  players[0].round3 = 100;
  players[1].round1 = 200;
  players[1].round2 = 200;
  players[1].round3 = 200; // tied 600, higher round3 wins
  players[2].round1 = 400;
  players[2].round2 = 300;
  players[2].round3 = 100; // 800

  const ranked = rankPlayers(players);
  assert.equal(ranked[0].id, 'C');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].total, 800);
  assert.equal(ranked[1].id, 'B');
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].id, 'A');
  assert.equal(ranked[2].rank, 3);
  assert.equal(getPlayerTotal(players[0]), 600);
});

test('adaptive puzzle pieces always fit empty spaces and complete the board without deadlocks', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let trial = 0; trial < 15; trial++) {
    let board = createEmptyBoard();
    let turns = 0;
    while (!isBoardComplete(board) && turns < PUZZLE_TOTAL_CELLS + 2) {
      const pieces = generateAdaptivePieces(board, rng);
      assert.ok(pieces.length >= 1, 'Must always offer at least one fitting piece');
      const pick = pieces[Math.floor(rng() * pieces.length)];
      for (const cell of pick.cells) {
        assert.equal(board[cell.r][cell.c], null, 'Piece cell must target an empty slot');
      }
      const before = countFilledCells(board);
      board = applyPieceToBoard(board, pick.cells, `p-${turns}`);
      assert.equal(countFilledCells(board), before + pick.cells.length);
      turns++;
    }
    assert.equal(isBoardComplete(board), true, `Board should finish cleanly in trial ${trial}`);
  }
});

test('general knowledge crossword definition has zero conflicts, zero illegal touches, and is fully connected', () => {
  assert.equal(CROSSWORD_CLUES.length, 10);
  const check = validateCrosswordDefinition(CROSSWORD_CLUES);
  assert.equal(check.valid, true, `Crossword errors: ${check.errors.join('; ')}`);

  const grid = buildCrosswordGrid(CROSSWORD_CLUES);
  // Check intersection: GARUDA (0,1..6) and ATLAS (0..4,2) share 'A' at (0,2)
  assert.equal(grid[0][2].letter, 'A');
  assert.deepEqual(grid[0][2].clueIds.sort(), ['1A', '2D']);
});

test('crossword burns a clue after 2 wrong attempts and reveals answer as gray', () => {
  const clue = CROSSWORD_CLUES[0]; // GARUDA
  const grid = buildCrosswordGrid(CROSSWORD_CLUES);
  const state = createInitialCrosswordState(CROSSWORD_CLUES);

  const attempt1 = submitCrosswordAttempt(clue, state[clue.id], 'A', 'SALAHH');
  assert.equal(attempt1.outcome, 'wrong');
  assert.equal(attempt1.nextProgress.status, 'open');
  assert.equal(attempt1.nextProgress.wrongAttempts, 1);

  const attempt2 = submitCrosswordAttempt(clue, attempt1.nextProgress, 'B', 'KELIRU');
  assert.equal(attempt2.outcome, 'burned');
  assert.equal(attempt2.nextProgress.status, 'burned');
  assert.equal(attempt2.nextProgress.wrongAttempts, 2);

  state[clue.id] = attempt2.nextProgress;
  const cellState = isCellRevealed(grid[0][1], state); // 'G' only belongs to 1A
  assert.equal(cellState.revealed, true);
  assert.equal(cellState.burnedOnly, true);

  for (const c of CROSSWORD_CLUES.slice(1)) {
    const res = submitCrosswordAttempt(c, state[c.id], 'C', c.answer.toLowerCase());
    assert.equal(res.outcome, 'correct');
    state[c.id] = res.nextProgress;
  }
  assert.equal(isCrosswordComplete(state), true);
});

test('math parser handles precedence, unicode symbols, powers, and rejects bare numbers or unsafe input', () => {
  const r1 = evaluateMathExpression('8×2+4');
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.value, 20);

  const r2 = evaluateMathExpression('2^3 + 12 ÷ 3 - 2');
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.value, 10);

  const r3 = evaluateMathExpression('(3+2)^2');
  assert.equal(r3.ok, true);
  if (r3.ok) assert.equal(r3.value, 25);

  assert.equal(evaluateMathExpression('20').ok, false);
  assert.equal(evaluateMathExpression('10/0').ok, false);
  assert.equal(evaluateMathExpression('alert(1)').ok, false);

  assert.equal(evaluateSpaceShot('8x2+4', 20).status, 'hit');
  assert.equal(evaluateSpaceShot('8x2+3', 20).status, 'miss');
  assert.equal(evaluateSpaceShot('20', 20).status, 'invalid');

  const next = pickNextTarget([20, 36, 45], [24, 30]);
  assert.equal([20, 36, 45].includes(next), false);
});

test('literacy puzzle question bank has balanced difficulties and valid correctIndex bounds', () => {
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const q of PUZZLE_QUESTIONS) {
    counts[q.difficulty]++;
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid index on ${q.id}`);
    if (q.kind === 'bs') assert.equal(q.options.length, 2);
  }
  assert.equal(counts.easy, 12);
  assert.equal(counts.medium, 12);
  assert.equal(counts.hard, 12);
});
