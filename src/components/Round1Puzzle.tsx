import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Move, XCircle } from 'lucide-react';
import { PLAYER_ORDER, PLAYER_THEMES } from '../game/assets';
import {
  applyPieceToBoard,
  countFilledCells,
  generateAdaptivePieces,
  isBoardComplete,
  PUZZLE_COLS,
  PUZZLE_ROWS,
  PUZZLE_TOTAL_CELLS,
} from '../game/puzzleLogic';
import { pickQuestion } from '../game/questions';
import {
  formatTimer,
  getPuzzlePiecePoints,
  ROUND1_QUESTION_SECONDS,
} from '../game/scoring';
import { sound } from '../game/sound';
import type {
  AdaptivePiece,
  Difficulty,
  GridCoord,
  NumeracyQuestion,
  PlayerId,
  PlayerState,
  PuzzleBoard,
} from '../game/types';
import { PlayerEmblem } from './PlayerEmblem';

interface Round1PuzzleProps {
  players: PlayerState[];
  boards: Record<PlayerId, PuzzleBoard>;
  activePlayerId: PlayerId;
  paused: boolean;
  onResolveTurn: (payload: {
    playerId: PlayerId;
    isCorrect: boolean;
    rewardPoints: number;
    nextBoard: PuzzleBoard;
    completedBoard: boolean;
  }) => void;
}

const DIFFICULTY_META: Record<Difficulty, { label: string; hint: string }> = {
  easy: { label: 'Mudah', hint: 'Wilayah kecil' },
  medium: { label: 'Sedang', hint: 'Wilayah sedang' },
  hard: { label: 'Sulit', hint: 'Wilayah besar' },
};

function PieceShapePreview({
  piece,
  accentHex,
  darkHex,
}: {
  piece: AdaptivePiece;
  accentHex: string;
  darkHex: string;
}) {
  const maxDim = Math.max(piece.rows, piece.cols);
  const cellSize = maxDim >= 3 ? 13 : 16;
  const gap = 2;
  const width = piece.cols * cellSize + (piece.cols - 1) * gap + 4;
  const height = piece.rows * cellSize + (piece.rows - 1) * gap + 4;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="shrink-0"
    >
      {piece.shape.map((pt) => (
        <rect
          key={`${pt.r}-${pt.c}`}
          x={2 + pt.c * (cellSize + gap)}
          y={2 + pt.r * (cellSize + gap)}
          width={cellSize}
          height={cellSize}
          rx={3}
          fill={accentHex}
          stroke={darkHex}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}

export function Round1Puzzle({
  players,
  boards,
  activePlayerId,
  paused,
  onResolveTurn,
}: Round1PuzzleProps) {
  const [turnNonce, setTurnNonce] = useState(0);
  const [selectedPieceIdx, setSelectedPieceIdx] = useState(0);
  const [placementIdx, setPlacementIdx] = useState(0);
  const [usedQuestionIds, setUsedQuestionIds] = useState<Set<string>>(() => new Set());
  const [activeQuestion, setActiveQuestion] = useState<{
    piece: AdaptivePiece;
    targetCells: GridCoord[];
    question: NumeracyQuestion;
    rewardPoints: number;
  } | null>(null);
  const [chosenOption, setChosenOption] = useState<number | null>(null);
  const [questionTimedOut, setQuestionTimedOut] = useState(false);
  const [questionTimer, setQuestionTimer] = useState(ROUND1_QUESTION_SECONDS);
  const lastQuestionTickRef = useRef(ROUND1_QUESTION_SECONDS);
  const [lastSnapped, setLastSnapped] = useState<{ playerId: PlayerId; keys: Set<string> } | null>(
    null
  );

  // Per-question 1-minute countdown timer
  useEffect(() => {
    if (!activeQuestion || chosenOption !== null || questionTimedOut || paused) return;
    const interval = window.setInterval(() => {
      setQuestionTimer((prev) => {
        const next = Math.max(0, prev - 1);
        if (next <= 10 && next > 0 && next !== lastQuestionTickRef.current) {
          sound.tick(true);
        }
        lastQuestionTickRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeQuestion, chosenOption, questionTimedOut, paused]);

  // Mark unanswered question as wrong automatically when 1-minute timer hits 0
  useEffect(() => {
    if (activeQuestion && chosenOption === null && !questionTimedOut && questionTimer <= 0) {
      setQuestionTimedOut(true);
      sound.wrong();
    }
  }, [activeQuestion, chosenOption, questionTimedOut, questionTimer]);

  const activeBoard = boards[activePlayerId];
  const activePlayer = players.find((p) => p.id === activePlayerId)!;
  const activeTheme = PLAYER_THEMES[activePlayerId];

  // Regenerate adaptive pieces whenever the active player or turn changes
  const adaptivePieces = useMemo(
    () => generateAdaptivePieces(activeBoard),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePlayerId, activeBoard, turnNonce]
  );

  const safePieceIdx = Math.min(selectedPieceIdx, Math.max(0, adaptivePieces.length - 1));
  const selectedPiece = adaptivePieces[safePieceIdx] ?? null;
  const targetCells = useMemo(() => {
    if (!selectedPiece) return [];
    const safePos = placementIdx % selectedPiece.placements.length;
    return selectedPiece.placements[safePos] ?? selectedPiece.cells;
  }, [selectedPiece, placementIdx]);

  const previewKeys = useMemo(
    () => new Set(targetCells.map((c) => `${c.r},${c.c}`)),
    [targetCells]
  );

  const handleSelectPiece = (idx: number) => {
    sound.click();
    setSelectedPieceIdx(idx);
    setPlacementIdx(0);
  };

  const handleCyclePlacement = () => {
    if (!selectedPiece || selectedPiece.placements.length <= 1) return;
    sound.click();
    setPlacementIdx((prev) => (prev + 1) % selectedPiece.placements.length);
  };

  const handleBoardCellClick = (playerId: PlayerId, r: number, c: number) => {
    if (playerId !== activePlayerId || !selectedPiece) return;
    if (boards[playerId][r][c] !== null) return;
    const matchIdx = selectedPiece.placements.findIndex((placement) =>
      placement.some((cell) => cell.r === r && cell.c === c)
    );
    if (matchIdx !== -1) {
      sound.click();
      setPlacementIdx(matchIdx);
    }
  };

  const handleOpenQuestion = () => {
    if (!selectedPiece) return;
    sound.click();
    const question = pickQuestion(selectedPiece.difficulty, usedQuestionIds);
    setUsedQuestionIds((prev) => {
      const next = new Set(prev);
      next.add(question.id);
      return next;
    });
    setChosenOption(null);
    setQuestionTimedOut(false);
    setQuestionTimer(ROUND1_QUESTION_SECONDS);
    lastQuestionTickRef.current = ROUND1_QUESTION_SECONDS;
    setActiveQuestion({
      piece: selectedPiece,
      targetCells,
      question,
      rewardPoints: getPuzzlePiecePoints(selectedPiece.shape.length),
    });
  };

  const handleAnswer = (optionIdx: number) => {
    if (!activeQuestion || chosenOption !== null || questionTimedOut) return;
    setChosenOption(optionIdx);
    const isCorrect = optionIdx === activeQuestion.question.correctIndex;
    if (isCorrect) {
      sound.correct();
    } else {
      sound.wrong();
    }
  };

  const handleContinueAfterAnswer = () => {
    if (!activeQuestion || (chosenOption === null && !questionTimedOut)) return;
    const isCorrect =
      !questionTimedOut && chosenOption === activeQuestion.question.correctIndex;
    const rewardPoints = activeQuestion.rewardPoints;
    const nextBoard = isCorrect
      ? applyPieceToBoard(activeBoard, activeQuestion.targetCells, activeQuestion.piece.id)
      : activeBoard;
    const completedBoard = isCorrect && isBoardComplete(nextBoard);

    if (isCorrect) {
      sound.pieceSnap();
      setLastSnapped({
        playerId: activePlayerId,
        keys: new Set(activeQuestion.targetCells.map((c) => `${c.r},${c.c}`)),
      });
    }

    setActiveQuestion(null);
    setChosenOption(null);
    setQuestionTimedOut(false);
    setSelectedPieceIdx(0);
    setPlacementIdx(0);
    setTurnNonce((n) => n + 1);

    onResolveTurn({
      playerId: activePlayerId,
      isCorrect,
      rewardPoints,
      nextBoard,
      completedBoard,
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 px-4 sm:px-6 lg:px-8 py-4 bg-[#F4F6F9] overflow-y-auto">
      {/* Three Player Puzzle Boards side-by-side */}
      <section
        aria-label="Tiga papan puzzle peserta"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5 items-stretch max-w-[1380px] w-full mx-auto my-auto"
      >
        {PLAYER_ORDER.map((pid) => {
          const player = players.find((p) => p.id === pid)!;
          const theme = PLAYER_THEMES[pid];
          const board = boards[pid];
          const filled = countFilledCells(board);
          const isActive = pid === activePlayerId;

          return (
            <div
              key={pid}
              data-testid={`puzzle-board-${pid}`}
              className={`flex flex-col rounded-2xl bg-white p-4 border transition-transform duration-200 ${
                isActive
                  ? `${theme.borderStrong} ring-4 ${theme.ring} shadow-md`
                  : 'border-slate-200 opacity-92'
              }`}
            >
              {/* Board Header */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerEmblem playerId={pid} size={28} />
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-slate-900 truncate">
                      {player.name}
                    </h2>
                    <p className="text-xs text-slate-500 truncate">{theme.puzzleTitle}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                    {filled}/{PUZZLE_TOTAL_CELLS}
                  </div>
                  <div className={`text-[11px] font-semibold ${isActive ? theme.text : 'text-slate-400'}`}>
                    {isActive ? 'Giliran Main' : 'Menunggu'}
                  </div>
                </div>
              </div>

              {/* 4x3 Interactive Visual Puzzle Grid */}
              <div
                className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-200"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${theme.softHex}, #E2E8F0)`,
                }}
              >
                {/* Very subtle ghost image guide beneath empty cells */}
                <img
                  src={theme.puzzleImage}
                  alt={`Panduan gambar puzzle ${theme.puzzleTitle}`}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-15 grayscale pointer-events-none select-none"
                />

                <div className="relative z-10 grid h-full w-full grid-cols-4 grid-rows-3">
                  {Array.from({ length: PUZZLE_ROWS }).map((_, r) =>
                    Array.from({ length: PUZZLE_COLS }).map((__, c) => {
                      const groupId = board[r][c];
                      const isFilled = groupId !== null;
                      const key = `${r},${c}`;
                      const isPreview = isActive && !isFilled && previewKeys.has(key);
                      const isFresh =
                        lastSnapped?.playerId === pid && lastSnapped.keys.has(key);

                      // Crisp inner grid lines on empty slots; seam lines only between distinct pieces once filled
                      const borderClasses = isFilled
                        ? `${r > 0 && board[r - 1][c] !== groupId ? 'border-t border-white/85' : ''} ${
                            c > 0 && board[r][c - 1] !== groupId ? 'border-l border-white/85' : ''
                          } ${isFresh ? 'animate-piece-snap' : ''}`
                        : isPreview
                          ? 'border border-white/80 cursor-pointer'
                          : 'border border-dashed border-slate-400/50';

                      const posX = (c / (PUZZLE_COLS - 1)) * 100;
                      const posY = (r / (PUZZLE_ROWS - 1)) * 100;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={!isActive || isFilled}
                          onClick={() => handleBoardCellClick(pid, r, c)}
                          aria-label={`Papan ${player.name} baris ${r + 1} kolom ${c + 1}${
                            isFilled ? ' sudah terpasang' : isPreview ? ' target potongan dipilih' : ' kosong'
                          }`}
                          className={`relative h-full w-full transition-opacity duration-150 ${borderClasses} ${
                            isActive && !isFilled ? 'cursor-pointer hover:bg-white/30' : ''
                          }`}
                          style={
                            isFilled
                              ? {
                                  backgroundImage: `url(${theme.puzzleImage})`,
                                  backgroundSize: `${PUZZLE_COLS * 100}% ${PUZZLE_ROWS * 100}%`,
                                  backgroundPosition: `${posX}% ${posY}%`,
                                }
                              : isPreview
                                ? {
                                    backgroundColor: `${theme.hex}4D`,
                                    boxShadow: `inset 0 0 0 2.5px ${theme.hex}`,
                                  }
                                : undefined
                          }
                        >
                          {!isFilled && isPreview && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold"
                              style={{ color: pid === 'C' ? '#78350F' : theme.darkHex }}
                            >
                              +
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Unified Single-Row Adaptive Piece Dock for the Active Player */}
      <section
        aria-label="Pilihan potongan puzzle adaptif"
        className="max-w-[1380px] w-full mx-auto rounded-2xl bg-white border border-slate-200 px-5 py-4 shadow-sm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Active turn brief */}
          <div className="flex items-center gap-3 min-w-0 lg:w-[250px] shrink-0">
            <PlayerEmblem playerId={activePlayerId} size={36} />
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                Giliran {activePlayer.name}
              </h3>
              <p className="text-xs text-slate-500 leading-snug">
                Makin besar wilayah, makin sulit soalnya.
              </p>
            </div>
          </div>

          {/* Adaptive polyomino option cards (always single row on desktop) */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 flex-1 lg:justify-center">
            {adaptivePieces.map((piece, idx) => {
              const isSelected = idx === safePieceIdx;
              const diff = DIFFICULTY_META[piece.difficulty];
              const area = piece.shape.length;
              return (
                <button
                  key={piece.id}
                  type="button"
                  onClick={() => handleSelectPiece(idx)}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 border text-left transition-transform transition-colors duration-150 cursor-pointer h-[74px] min-w-[168px] shrink-0 ${
                    isSelected
                      ? `${activeTheme.bgSoft} ${activeTheme.borderStrong} -translate-y-0.5 shadow-sm`
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center shrink-0">
                    <PieceShapePreview
                      piece={piece}
                      accentHex={isSelected ? activeTheme.hex : '#64748B'}
                      darkHex={isSelected ? activeTheme.darkHex : '#334155'}
                    />
                  </div>
                  <div className="leading-snug">
                    <div className="text-sm font-bold text-slate-900 whitespace-nowrap">
                      {diff.label}
                    </div>
                    <div className="text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {area} kotak · +{getPuzzlePiecePoints(area)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Placement tweak + Primary Open Question CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            {selectedPiece && selectedPiece.placements.length > 1 && (
              <button
                type="button"
                onClick={handleCyclePlacement}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Move className="h-4 w-4" />
                Geser Posisi
              </button>
            )}
            <button
              type="button"
              disabled={!selectedPiece}
              onClick={handleOpenQuestion}
              className={`inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm sm:text-base font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${activeTheme.bgSolid} ${activeTheme.bgSolidHover} ${activeTheme.textOnSolid}`}
            >
              Jawab Soal
              <ArrowRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Question Modal Dialog with 1-minute countdown */}
      {activeQuestion && (() => {
        const isResolved = chosenOption !== null || questionTimedOut;
        const isCorrectAnswer =
          !questionTimedOut && chosenOption === activeQuestion.question.correctIndex;
        const isUrgent = !isResolved && questionTimer <= 10;
        const ratio = Math.max(0, Math.min(1, questionTimer / ROUND1_QUESTION_SECONDS));

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="puzzle-question-title"
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
          >
            <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 shadow-2xl animate-pop-in">
              {/* Dialog Header */}
              <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-slate-200">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerEmblem playerId={activePlayerId} size={34} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900">
                      {activePlayer.name} · +{activeQuestion.rewardPoints} poin
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      Literasi · {DIFFICULTY_META[activeQuestion.piece.difficulty].label} ({activeQuestion.piece.shape.length} kotak) ·{' '}
                      {activeQuestion.question.kind === 'pg' ? 'Pilihan Ganda' : 'Benar / Salah'} ·{' '}
                      {activeQuestion.question.topic}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div
                    data-testid="question-timer"
                    aria-label="Sisa waktu menjawab soal"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-base font-bold tabular-nums ${
                      questionTimedOut || isUrgent
                        ? 'bg-red-50 border-red-500 text-red-700'
                        : 'bg-slate-900 border-slate-900 text-amber-300'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    {formatTimer(questionTimer)}
                  </div>
                  <PieceShapePreview
                    piece={activeQuestion.piece}
                    accentHex={activeTheme.hex}
                    darkHex={activeTheme.darkHex}
                  />
                </div>
              </div>

              {/* 1-minute compositor-scaled progress bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 mt-3" aria-hidden="true">
                <div
                  className={`h-full w-full origin-left transition-transform duration-300 ${
                    questionTimedOut || isUrgent ? 'bg-red-600' : 'bg-amber-500'
                  }`}
                  style={{ transform: `scaleX(${ratio})` }}
                />
              </div>

              {/* Prompt */}
              <h2
                id="puzzle-question-title"
                className="mt-5 font-display text-lg sm:text-xl font-bold leading-snug text-slate-900"
              >
                {activeQuestion.question.prompt}
              </h2>

              {/* Answer Options */}
              <div
                className={`mt-5 grid gap-2.5 ${
                  activeQuestion.question.kind === 'bs' ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {activeQuestion.question.options.map((opt, idx) => {
                  const isSelected = chosenOption === idx;
                  const isRightOption = idx === activeQuestion.question.correctIndex;
                  const letter = String.fromCharCode(65 + idx);

                  let styleClass =
                    'bg-slate-50 border-slate-200 text-slate-900 hover:bg-slate-100 hover:border-slate-400';
                  if (isResolved) {
                    if (isRightOption) {
                      styleClass = 'bg-emerald-50 border-emerald-600 text-emerald-950 font-semibold';
                    } else if (isSelected && !isRightOption) {
                      styleClass = 'bg-red-50 border-red-500 text-red-900';
                    } else {
                      styleClass = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isResolved}
                      onClick={() => handleAnswer(idx)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-base transition-colors min-h-[52px] ${styleClass} ${
                        !isResolved ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        {activeQuestion.question.kind === 'pg' && (
                          <span className="font-mono text-xs font-bold text-slate-500 w-5">
                            {letter}.
                          </span>
                        )}
                        <span>{opt}</span>
                      </span>
                      {isResolved && isRightOption && (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      )}
                      {isResolved && isSelected && !isRightOption && (
                        <XCircle className="h-5 w-5 text-red-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Feedback & Continue CTA */}
              {isResolved && (
                <div className="mt-5 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        isCorrectAnswer ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isCorrectAnswer
                        ? `Benar! Potongan puzzle terpasang (+${activeQuestion.rewardPoints} poin)`
                        : questionTimedOut
                          ? 'Waktu habis! Jawaban dianggap salah (0 poin)'
                          : 'Belum tepat. Potongan belum terpasang (0 poin)'}
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                      {activeQuestion.question.explanation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleContinueAfterAnswer}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lanjutkan
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
