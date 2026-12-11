import type { PlayerId } from '../game/types';
import { PLAYER_THEMES } from '../game/assets';

interface PlayerEmblemProps {
  playerId: PlayerId;
  size?: number;
  className?: string;
}

/**
 * Distinct geometric emblem per player (A: rounded square, B: circle, C: diamond)
 * so identity is always recognizable beyond color alone.
 */
export function PlayerEmblem({ playerId, size = 28, className = '' }: PlayerEmblemProps) {
  const theme = PLAYER_THEMES[playerId];
  const ink = playerId === 'C' ? '#0F172A' : '#FFFFFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {playerId === 'A' && (
        <>
          <rect
            x="2.5"
            y="2.5"
            width="23"
            height="23"
            rx="6"
            fill={theme.hex}
            stroke={theme.darkHex}
            strokeWidth="2"
          />
          <path d="M7 6.5H21" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {playerId === 'B' && (
        <>
          <circle
            cx="14"
            cy="14"
            r="11.5"
            fill={theme.hex}
            stroke={theme.darkHex}
            strokeWidth="2"
          />
          <path
            d="M8.5 7.2A8.5 8.5 0 0 1 19.5 7.2"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {playerId === 'C' && (
        <>
          <rect
            x="14"
            y="1.8"
            width="17.2"
            height="17.2"
            rx="3.2"
            transform="rotate(45 14 1.8)"
            fill="#F59E0B"
            stroke={theme.darkHex}
            strokeWidth="2"
          />
          <path
            d="M11 7.2L14 4.2L17 7.2"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      <text
        x="14"
        y="18.5"
        textAnchor="middle"
        fill={ink}
        fontSize="12.5"
        fontWeight="800"
        fontFamily="Bricolage Grotesque, sans-serif"
      >
        {playerId}
      </text>
    </svg>
  );
}
