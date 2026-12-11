import { useEffect, useState } from 'react';
import { ArrowRight, Award, Clock, Crown } from 'lucide-react';
import { rankPlayers } from '../game/scoring';
import { sound } from '../game/sound';
import type { PlayerId, PlayerState } from '../game/types';
import { ConfettiBurst } from './ConfettiBurst';
import { PlayerEmblem } from './PlayerEmblem';

interface RoundSummaryModalProps {
  completedRound: 1 | 2;
  players: PlayerState[];
  puzzleWinnerId?: PlayerId | null;
  timeUp?: boolean;
  burnedCount?: number;
  onNextRound: () => void;
}

/**
 * Dramatic interim scoreboard modal displaying a staggered Olympic podium
 * reveal (3rd -> 2nd -> 1st), sound effects, and confetti burst.
 */
export function RoundSummaryModal({
  completedRound,
  players,
  puzzleWinnerId,
  timeUp = false,
  burnedCount = 0,
  onNextRound,
}: RoundSummaryModalProps) {
  const [revealStage, setRevealStage] = useState<0 | 1 | 2 | 3>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 3;
    }
    return 0;
  });

  useEffect(() => {
    if (revealStage === 3) return;
    sound.podiumRoll();
    const t1 = window.setTimeout(() => {
      setRevealStage(1);
      sound.podiumStep(3);
    }, 320);
    const t2 = window.setTimeout(() => {
      setRevealStage(2);
      sound.podiumStep(2);
    }, 820);
    const t3 = window.setTimeout(() => {
      setRevealStage(3);
      sound.podiumStep(1);
    }, 1360);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
    // Run once when modal mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ranked = rankPlayers(players);
  const [first, second, third] = ranked;
  const podiumOrder = [second, first, third];

  const puzzleWinner = puzzleWinnerId
    ? players.find((p) => p.id === puzzleWinnerId) ?? null
    : null;

  const isRankVisible = (rank: 1 | 2 | 3) => {
    if (rank === 3) return revealStage >= 1;
    if (rank === 2) return revealStage >= 2;
    return revealStage >= 3;
  };

  const nextLabel =
    completedRound === 1
      ? 'Lanjut ke Babak 2: Teka-Teki Silang'
      : 'Lanjut ke Babak 3: Antariksa Numerasi';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-summary-title"
      onClick={() => {
        if (revealStage < 3) {
          setRevealStage(3);
          sound.podiumStep(1);
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070E22]/82 p-4"
    >
      <ConfettiBurst active={revealStage === 3} />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl rounded-2xl bg-[#0E1A38] border border-amber-300/35 p-6 sm:p-8 shadow-2xl text-white animate-pop-in overflow-hidden"
      >
        {/* Subtle radial spotlight behind first-place pedestal */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.22),transparent_70%)]"
        />

        <div className="relative text-center">
          <p className="text-xs font-mono font-bold text-amber-300">
            Babak {completedRound} dari 3 selesai
          </p>
          <h2
            id="round-summary-title"
            className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white"
          >
            Perolehan Skor Sementara
          </h2>

          {completedRound === 1 && puzzleWinner && (
            <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Award className="h-4.5 w-4.5 shrink-0" />
              {puzzleWinner.name} menyelesaikan papan puzzle terlebih dahulu!
            </p>
          )}
          {completedRound === 1 && !puzzleWinner && timeUp && (
            <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-amber-200">
              <Clock className="h-4.5 w-4.5 shrink-0" />
              Waktu 15 menit habis — seluruh poin sementara diakumulasikan.
            </p>
          )}
          {completedRound === 2 && (
            <p className="mt-2 text-sm text-slate-300">
              Seluruh 10 soal pengetahuan umum selesai
              {burnedCount > 0 ? ` (${burnedCount} soal hangus).` : '.'}
            </p>
          )}
        </div>

        {/* Staggered Olympic Podium: 2nd - 1st - 3rd */}
        <div className="relative mt-7 grid grid-cols-3 items-end gap-3 sm:gap-5 max-w-lg mx-auto min-h-[224px]">
          {podiumOrder.map((p) => {
            const visible = isRankVisible(p.rank);
            const isFirst = p.rank === 1;
            const isSecond = p.rank === 2;
            const barHeight = isFirst ? 'h-28' : isSecond ? 'h-20' : 'h-14';
            const barStyle = isFirst
              ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.38)]'
              : isSecond
                ? 'bg-slate-200 border-white text-slate-900'
                : 'bg-orange-300/90 border-orange-200 text-slate-950';
            const roundScore = completedRound === 1 ? p.round1 : p.round2;

            return (
              <div
                key={p.id}
                className={`flex flex-col items-center text-center ${
                  visible ? 'animate-podium-rise' : 'opacity-0 translate-y-8'
                }`}
              >
                {isFirst && visible && (
                  <Crown
                    aria-hidden="true"
                    className="h-7 w-7 text-amber-300 fill-amber-300 mb-1 animate-crown-drop"
                  />
                )}
                <PlayerEmblem playerId={p.id} size={isFirst ? 48 : 36} />
                <div className="mt-2 font-display text-sm sm:text-base font-bold text-white truncate max-w-full">
                  {p.name}
                </div>
                <div className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums leading-tight">
                  {p.total}
                </div>
                <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                  B{completedRound}: {roundScore >= 0 ? `+${roundScore}` : `−${Math.abs(roundScore)}`}
                </div>
                <div
                  className={`mt-2 flex w-full items-center justify-center rounded-t-xl border-t-2 border-x-2 font-display text-2xl sm:text-3xl font-extrabold ${barHeight} ${barStyle}`}
                >
                  {p.rank}
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact standings readout */}
        <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-700/80">
          <div className="text-xs text-slate-300 tabular-nums">
            {revealStage < 3
              ? 'Mengumumkan posisi podium...'
              : `Memimpin sementara: ${first.name} (${first.total} poin)`}
          </div>
          <button
            type="button"
            onClick={onNextRound}
            className="inline-flex items-center justify-center gap-2.5 w-full sm:w-auto rounded-xl bg-amber-400 px-6 py-3 text-sm sm:text-base font-bold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            {nextLabel}
            <ArrowRight className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
