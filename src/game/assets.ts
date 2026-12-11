import type { PlayerId } from './types';

export const TITLE_BG_SRC = '/src/assets/images/title_school_bg_1796992342449.jpg';

export interface PlayerTheme {
  id: PlayerId;
  colorName: string;
  defaultName: string;
  hex: string;
  darkHex: string;
  softHex: string;
  borderHex: string;
  spaceAccentHex: string;
  bgSolid: string;
  bgSolidHover: string;
  bgSoft: string;
  border: string;
  borderStrong: string;
  text: string;
  textOnSolid: string;
  ring: string;
  puzzleImage: string;
  puzzleTitle: string;
  keyHint: string;
}

export const PLAYER_ORDER: PlayerId[] = ['A', 'B', 'C'];

export const PLAYER_THEMES: Record<PlayerId, PlayerTheme> = {
  A: {
    id: 'A',
    colorName: 'Merah',
    defaultName: 'Peserta A',
    hex: '#DC2626',
    darkHex: '#991B1B',
    softHex: '#FEF2F2',
    borderHex: '#FCA5A5',
    spaceAccentHex: '#EF4444',
    bgSolid: 'bg-red-600',
    bgSolidHover: 'hover:bg-red-700',
    bgSoft: 'bg-red-50',
    border: 'border-red-200',
    borderStrong: 'border-red-600',
    text: 'text-red-700',
    textOnSolid: 'text-white',
    ring: 'ring-red-500/30',
    puzzleImage: '/src/assets/images/puzzle_art_a_1796987818124.jpg',
    puzzleTitle: 'Pasar Terapung Nusantara',
    keyHint: '1',
  },
  B: {
    id: 'B',
    colorName: 'Biru',
    defaultName: 'Peserta B',
    hex: '#2563EB',
    darkHex: '#1E40AF',
    softHex: '#EFF6FF',
    borderHex: '#93C5FD',
    spaceAccentHex: '#3B82F6',
    bgSolid: 'bg-blue-600',
    bgSolidHover: 'hover:bg-blue-700',
    bgSoft: 'bg-blue-50',
    border: 'border-blue-200',
    borderStrong: 'border-blue-600',
    text: 'text-blue-700',
    textOnSolid: 'text-white',
    ring: 'ring-blue-500/30',
    puzzleImage: '/src/assets/images/puzzle_art_b_1796987817642.jpg',
    puzzleTitle: 'Pelayaran Pinisi',
    keyHint: '2',
  },
  C: {
    id: 'C',
    colorName: 'Kuning',
    defaultName: 'Peserta C',
    hex: '#D97706',
    darkHex: '#92400E',
    softHex: '#FFFBEB',
    borderHex: '#FCD34D',
    spaceAccentHex: '#F59E0B',
    bgSolid: 'bg-amber-400',
    bgSolidHover: 'hover:bg-amber-500',
    bgSoft: 'bg-amber-50',
    border: 'border-amber-300',
    borderStrong: 'border-amber-500',
    text: 'text-amber-800',
    textOnSolid: 'text-slate-950',
    ring: 'ring-amber-400/40',
    puzzleImage: '/src/assets/images/puzzle_art_c_1796987818174.jpg',
    puzzleTitle: 'Terasering Pagi',
    keyHint: '3',
  },
};
