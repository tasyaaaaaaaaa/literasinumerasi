import { useState } from 'react';
import { Play, Users, Volume2, VolumeX, X } from 'lucide-react';
import { PLAYER_ORDER, PLAYER_THEMES, TITLE_BG_SRC } from '../game/assets';
import type { PlayerId } from '../game/types';
import { PlayerEmblem } from './PlayerEmblem';

interface TitleScreenProps {
  playerNames: Record<PlayerId, string>;
  onChangeName: (id: PlayerId, name: string) => void;
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

/**
 * Custom academic shield crest logo for PKBM Al-Mujahidin Pundoha
 * anchored in the top-right corner of the Title Screen.
 */
function SchoolCrestLogo() {
  return (
    <div
      className="flex items-center gap-3 rounded-2xl bg-[#0A2520]/90 border border-amber-300/55 px-3.5 py-2 shadow-[0_10px_28px_rgba(4,20,16,0.42)]"
      aria-label="Logo PKBM Al-Mujahidin Pundoha"
    >
      <div className="hidden sm:block text-right leading-tight">
        <div className="font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
          PKBM Al-Mujahidin
        </div>
        <div className="text-[11px] font-semibold tracking-wide text-amber-300 whitespace-nowrap">
          Pundoha
        </div>
      </div>

      <svg
        width="46"
        height="46"
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="Lambang perisai PKBM Al-Mujahidin Pundoha"
        className="shrink-0"
      >
        {/* Outer gold-rimmed crest shield */}
        <path
          d="M32 4L55 12.5V30.5C55 44.8 45.2 55.4 32 60C18.8 55.4 9 44.8 9 30.5V12.5L32 4Z"
          fill="#065F46"
          stroke="#FBBF24"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Inner shield hairline */}
        <path
          d="M32 9L50 15.8V30.2C50 41.8 42.1 50.6 32 54.6C21.9 50.6 14 41.8 14 30.2V15.8L32 9Z"
          stroke="#FDE68A"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {/* Rising 8-point knowledge star */}
        <path
          d="M32 14L34.3 20L40.2 17.8L38 23.7L44 26L38 28.3L40.2 34.2L34.3 32L32 38L29.7 32L23.8 34.2L26 28.3L20 26L26 23.7L23.8 17.8L29.7 20L32 14Z"
          fill="#FBBF24"
        />
        <circle cx="32" cy="26" r="3.4" fill="#064E3B" />
        {/* Open book symbol */}
        <path
          d="M19 36.5C24.2 35.4 28.5 36.8 32 39.8C35.5 36.8 39.8 35.4 45 36.5V46.2C39.8 45.2 35.5 46.5 32 49.4C28.5 46.5 24.2 45.2 19 46.2V36.5Z"
          fill="#FFFDF7"
          stroke="#F59E0B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="32" y1="39.8" x2="32" y2="49.4" stroke="#065F46" strokeWidth="1.6" />
        {/* Subtle page lines */}
        <line x1="22.5" y1="40.3" x2="29" y2="41.8" stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" />
        <line x1="22.5" y1="43.3" x2="29" y2="44.8" stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" />
        <line x1="41.5" y1="40.3" x2="35" y2="41.8" stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" />
        <line x1="41.5" y1="43.3" x2="35" y2="44.8" stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function TitleScreen({
  playerNames,
  onChangeName,
  onStart,
  muted,
  onToggleMute,
}: TitleScreenProps) {
  const [showNames, setShowNames] = useState(false);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#12304A] select-none">
      {/* Full-bleed school campus illustration */}
      <img
        src={TITLE_BG_SRC}
        alt="Ilustrasi suasana halaman sekolah di pagi hari yang cerah dengan siswa membaca buku"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-right pointer-events-none"
      />

      {/* Directional contrast scrim on the left half keeping the school building sunlit and bright */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#082036]/90 via-[#0B2B44]/68 via-45% to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-24 pointer-events-none bg-gradient-to-t from-[#061828]/78 to-transparent"
      />

      {/* Top-right zone: compact mute button + school emblem logo anchored strictly in top-right corner */}
      <div className="absolute top-5 right-6 z-20 flex items-center gap-3">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0A2520]/85 text-amber-100 border border-amber-200/30 hover:bg-[#113A32] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        <SchoolCrestLogo />
      </div>

      {/* Left-side Title Lockup & Actions over calm sky negative space */}
      <div className="relative z-10 flex h-full max-w-[680px] flex-col justify-center px-8 sm:px-14 lg:px-20">
        {/* Triad player identity accent strip matching Merah / Biru / Kuning */}
        <svg
          width="176"
          height="28"
          viewBox="0 0 176 28"
          fill="none"
          aria-hidden="true"
          className="mb-4"
        >
          <rect x="1" y="4" width="20" height="20" rx="5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.8" />
          <circle cx="40" cy="14" r="10" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.8" />
          <rect
            x="69"
            y="2.5"
            width="16.2"
            height="16.2"
            rx="3"
            transform="rotate(45 69 2.5)"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="1.8"
          />
          <line x1="92" y1="14" x2="164" y2="14" stroke="#FCD34D" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="171" cy="14" r="3" fill="#FCD34D" />
        </svg>

        <h1 className="font-display font-extrabold tracking-tight text-balance drop-shadow-[0_6px_22px_rgba(4,16,28,0.55)]">
          <span className="block text-xl sm:text-2xl font-bold text-amber-200 tracking-normal mb-1">
            Welcome to
          </span>
          <span className="block text-4xl sm:text-5xl lg:text-[56px] leading-[1.05] text-white">
            Game Literasi Numerasi
          </span>
          <span className="block mt-2 text-2xl sm:text-3xl lg:text-[34px] leading-tight text-amber-300">
            PKBM Al-Mujahidin Pundoha
          </span>
        </h1>

        {/* Quiet unboxed 3-round sequence line */}
        <p className="mt-4 text-sm sm:text-base font-medium text-slate-100/95 tracking-wide">
          Puzzle Literasi <span aria-hidden="true" className="mx-2 text-amber-300">·</span> TTS Pengetahuan Umum{' '}
          <span aria-hidden="true" className="mx-2 text-amber-300">·</span> Antariksa Numerasi
        </p>

        {/* Primary CTA & optional secondary name customization */}
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="inline-flex items-center gap-3 rounded-xl bg-amber-400 px-8 py-4 text-lg font-bold text-slate-950 shadow-[0_6px_0_#B45309,0_16px_30px_rgba(0,0,0,0.35)] hover:bg-amber-300 active:translate-y-[2px] active:shadow-[0_4px_0_#B45309] transition-transform transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            Mulai Permainan
          </button>

          <button
            type="button"
            onClick={() => setShowNames((prev) => !prev)}
            aria-expanded={showNames}
            className="inline-flex items-center gap-2.5 rounded-xl bg-[#0A2520]/85 border border-slate-100/30 px-5 py-4 text-base font-semibold text-white hover:bg-[#113A32] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <Users className="h-4.5 w-4.5 text-amber-300" />
            Nama Peserta
          </button>
        </div>

        {/* Inline player name drawer (opened strictly on user demand) */}
        {showNames && (
          <div className="mt-5 max-w-md rounded-xl bg-[#082030]/95 border border-slate-200/25 p-5 shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="font-display text-base font-bold text-white">Atur Nama 3 Peserta</h2>
              <button
                type="button"
                onClick={() => setShowNames(false)}
                aria-label="Tutup pengaturan nama"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {PLAYER_ORDER.map((id) => {
                const theme = PLAYER_THEMES[id];
                const inputId = `player-name-${id}`;
                return (
                  <label key={id} htmlFor={inputId} className="flex items-center gap-3">
                    <PlayerEmblem playerId={id} size={28} />
                    <span className="w-16 text-sm font-medium text-slate-200 shrink-0">
                      {theme.colorName}
                    </span>
                    <input
                      id={inputId}
                      type="text"
                      maxLength={18}
                      value={playerNames[id]}
                      placeholder={theme.defaultName}
                      onChange={(e) => onChangeName(id, e.target.value)}
                      className="flex-1 min-w-0 rounded-lg bg-[#051520] border border-slate-400/50 px-3 py-2 text-sm font-medium text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Single flat borderless bottom control-hint line */}
      <div className="absolute inset-x-0 bottom-5 z-10 px-8 sm:px-14 lg:px-20 pointer-events-none">
        <p className="text-xs sm:text-sm font-medium text-slate-100/85 tracking-wide">
          3 Pemain · Enter Mulai · Esc Jeda · M Suara
        </p>
      </div>
    </main>
  );
}
