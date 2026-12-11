import { useEffect, useState } from 'react';
import { Crown, Home, RotateCcw, Trophy } from 'lucide-react';
import { rankPlayers } from '../game/scoring';
import { sound } from '../game/sound';
import type { PlayerState } from '../game/types';
import { ConfettiBurst } from './ConfettiBurst';
import { PlayerEmblem } from './PlayerEmblem';

interface FinalPodiumModalProps {
  players: PlayerState[];
  onPlayAgain: () => void;
  onGoTitle: () => void;
}

export function FinalPodiumModal({
  players,
  onPlayAgain,
  onGoTitle,
}: FinalPodiumModalProps) {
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
    }, 360);
    const t2 = window.setTimeout(() => {
      setRevealStage(2);
      sound.podiumStep(2);
    }, 920);
    const t3 = window.setTimeout(() => {
      setRevealStage(3);
      sound.podiumStep(1);
    }, 1520);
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

  const isRankVisible = (rank: 1 | 2 | 3) => {
    if (rank === 3) return revealStage >= 1;
    if (rank === 2) return revealStage >= 2;
    return revealStage >= 3;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-podium-title"
      onClick={() => {
        if (revealStage < 3) {
          setRevealStage(3);
          sound.podiumStep(1);
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C1D]/86 p-4 overflow-y-auto"
    >
      <ConfettiBurst active={revealStage === 3} />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl rounded-2xl bg-[#0E1A38] border border-amber-300/45 p-6 sm:p-8 shadow-2xl text-white animate-pop-in overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-60 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.28),transparent_70%)]"
        />

        <div className="relative text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/45">
            <Trophy className="h-6 w-6" />
          </div>
          <p className="mt-3 text-xs font-mono font-bold text-amber-300">
            Hasil Akhir · 3 Babak
          </p>
          <h2
            id="final-podium-title"
            className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white text-balance"
          >
            {revealStage === 3 ? `Selamat, ${first.name} Juara 1!` : 'Mengumumkan Pemenang...'}
          </h2>
        </div>

        {/* Dramatic Visual Olympic Podium: 2nd - 1st - 3rd */}
        <div className="relative mt-6 grid grid-cols-3 items-end gap-3 sm:gap-5 max-w-lg mx-auto min-h-[214px]">
          {podiumOrder.map((p) => {
            const visible = isRankVisible(p.rank);
            const isFirst = p.rank === 1;
            const isSecond = p.rank === 2;
            const barHeight = isFirst ? 'h-28' : isSecond ? 'h-20' : 'h-14';
            const barColor = isFirst
              ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_32px_rgba(251,191,36,0.45)]'
              : isSecond
                ? 'bg-slate-200 border-white text-slate-900'
                : 'bg-orange-300/90 border-orange-200 text-slate-950';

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
                <div className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums">
                  {p.total}
                </div>
                <div
                  className={`mt-2 flex w-full items-center justify-center rounded-t-xl border-t-2 border-x-2 font-display text-2xl sm:text-3xl font-extrabold ${barHeight} ${barColor}`}
                >
                  {p.rank}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full 3-round tabular score breakdown */}
        <div className="relative mt-6 overflow-x-auto border-y border-slate-700/80">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/80 text-left text-xs font-semibold text-slate-300">
                <th className="py-2.5 pr-3">Peringkat</th>
                <th className="py-2.5 pr-3">Peserta</th>
                <th className="py-2.5 px-2 text-right">Babak 1</th>
                <th className="py-2.5 px-2 text-right">Babak 2</th>
                <th className="py-2.5 px-2 text-right">Babak 3</th>
                <th className="py-2.5 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono tabular-nums">
              {ranked.map((p) => (
                <tr key={p.id} className={p.rank === 1 ? 'bg-amber-400/12' : undefined}>
                  <td className="py-2.5 pr-3 font-bold text-amber-200">Juara {p.rank}</td>
                  <td className="py-2.5 pr-3 font-sans font-semibold text-white">{p.name}</td>
                  <td className="py-2.5 px-2 text-right text-slate-200">{p.round1}</td>
                  <td className="py-2.5 px-2 text-right text-slate-200">
                    {p.round2 >= 0 ? p.round2 : `−${Math.abs(p.round2)}`}
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-200">{p.round3}</td>
                  <td className="py-2.5 pl-2 text-right font-bold text-amber-300">{p.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="relative mt-6 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={onGoTitle}
            className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-xl border border-slate-600 bg-[#132247] px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-[#1B2F61] transition-colors cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Ke Layar Utama
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-xl bg-amber-400 px-6 py-3 text-sm sm:text-base font-bold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Main Lagi
          </button>
        </div>
      </div>
    </div>
  );
}
