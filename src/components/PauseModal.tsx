import { FastForward, Home, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  currentRound: 1 | 2 | 3;
  onResume: () => void;
  onFinishRoundEarly: () => void;
  onRestart: () => void;
  onGoTitle: () => void;
}

export function PauseModal({
  currentRound,
  onResume,
  onFinishRoundEarly,
  onRestart,
  onGoTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl animate-pop-in">
        <p className="text-xs font-mono font-bold text-slate-500">Babak {currentRound} dari 3</p>
        <h2
          id="pause-modal-title"
          className="mt-1 font-display text-2xl font-extrabold text-slate-900"
        >
          Permainan Dijeda
        </h2>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white" />
            Lanjutkan
          </button>

          <button
            type="button"
            onClick={onFinishRoundEarly}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <FastForward className="h-4 w-4" />
            {currentRound < 3 ? `Akhiri Babak ${currentRound}` : 'Akhiri & Lihat Peringkat'}
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Mulai Ulang dari Babak 1
          </button>

          <button
            type="button"
            onClick={onGoTitle}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-transparent px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Ke Layar Utama
          </button>
        </div>
      </div>
    </div>
  );
}
