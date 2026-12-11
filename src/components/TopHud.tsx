import { Pause, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_THEMES } from '../game/assets';
import { formatTimer, getPlayerTotal } from '../game/scoring';
import type { PlayerId, PlayerState } from '../game/types';
import { PlayerEmblem } from './PlayerEmblem';

interface TopHudProps {
  round: 1 | 2 | 3;
  roundTitle: string;
  roundSubtitle: string;
  players: PlayerState[];
  activePlayerId: PlayerId | null;
  darkSurface?: boolean;
  timerSeconds?: number;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function TopHud({
  round,
  roundTitle,
  roundSubtitle,
  players,
  activePlayerId,
  darkSurface = false,
  timerSeconds,
  muted,
  onToggleMute,
  onPause,
}: TopHudProps) {
  const isUrgent = timerSeconds !== undefined && timerSeconds <= 15;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b shrink-0 ${
        darkSurface
          ? 'bg-[#091124] border-slate-700/80 text-white'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* Round identification */}
      <div className="min-w-0">
        <div className="flex items-baseline gap-2.5">
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              darkSurface ? 'text-amber-300' : 'text-slate-500'
            }`}
          >
            Babak {round}/3
          </span>
          <span aria-hidden="true" className={darkSurface ? 'text-slate-600' : 'text-slate-300'}>
            ·
          </span>
          <h1 className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
            {roundTitle}
          </h1>
        </div>
        <p
          className={`text-xs truncate ${
            darkSurface ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          {roundSubtitle}
        </p>
      </div>

      {/* Live 3-player scoreboard cluster */}
      <div className="flex items-center gap-2 sm:gap-3" aria-label="Papan skor peserta">
        {players.map((p) => {
          const theme = PLAYER_THEMES[p.id];
          const isActive = activePlayerId === p.id;
          const roundScore = round === 1 ? p.round1 : round === 2 ? p.round2 : p.round3;
          const total = getPlayerTotal(p);

          return (
            <div
              key={p.id}
              data-testid={`hud-player-${p.id}`}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 border transition-colors duration-150 ${
                darkSurface
                  ? isActive
                    ? 'bg-[#162447] border-amber-400'
                    : 'bg-[#0F1B36] border-slate-700/80'
                  : isActive
                    ? `${theme.bgSoft} ${theme.borderStrong}`
                    : 'bg-slate-50 border-slate-200'
              }`}
            >
              <PlayerEmblem playerId={p.id} size={26} />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="max-w-[78px] sm:max-w-[104px] truncate">{p.name}</span>
                  {isActive && (
                    <span
                      className={`text-[10px] font-bold ${
                        darkSurface ? 'text-amber-300' : theme.text
                      }`}
                    >
                      Giliran
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                  <span className="text-sm sm:text-base font-bold" data-testid={`score-total-${p.id}`}>
                    {Math.round(total)}
                  </span>
                  <span
                    className={`text-[11px] ${
                      darkSurface ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    (B{round}: {roundScore >= 0 ? roundScore : `−${Math.abs(roundScore)}`})
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional countdown timer (Round 3) + compact icon utilities */}
      <div className="flex items-center gap-2 shrink-0">
        {timerSeconds !== undefined && (
          <div
            data-testid={`round${round}-timer`}
            aria-label={`Sisa waktu babak ${round}`}
            aria-live="off"
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 border font-mono tabular-nums ${
              isUrgent
                ? darkSurface
                  ? 'bg-red-950/90 border-red-400 text-red-100'
                  : 'bg-red-50 border-red-500 text-red-700'
                : darkSurface
                  ? 'bg-[#132245] border-slate-600 text-amber-300'
                  : 'bg-slate-900 border-slate-900 text-amber-300'
            }`}
          >
            <span className="text-lg sm:text-xl font-bold leading-none">
              {formatTimer(timerSeconds)}
            </span>
            {isUrgent && (
              <span
                className={`font-sans text-[11px] font-semibold whitespace-nowrap ${
                  darkSurface ? 'text-red-200' : 'text-red-700'
                }`}
              >
                Segera Habis
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            darkSurface
              ? 'bg-[#101D3B] border-slate-700 text-slate-200 hover:bg-[#1A2D57]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Jeda permainan"
          className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            darkSurface
              ? 'bg-[#101D3B] border-slate-700 text-slate-200 hover:bg-[#1A2D57]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Pause className="h-4.5 w-4.5" />
        </button>
      </div>
    </div>
  );
}
