import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import { PLAYER_ORDER, PLAYER_THEMES } from '../game/assets';
import {
  buildCrosswordGrid,
  CROSSWORD_SIZE,
  getClueCoords,
  isCellRevealed,
  normalizeAnswer,
  submitCrosswordAttempt,
} from '../game/crosswordLogic';
import { CROSSWORD_CLUES } from '../game/questions';
import { ROUND2_MAX_WRONG } from '../game/scoring';
import { sound } from '../game/sound';
import type { ClueProgress, CrosswordClue, PlayerId, PlayerState } from '../game/types';
import { PlayerEmblem } from './PlayerEmblem';

interface Round2CrosswordProps {
  players: PlayerState[];
  progress: Record<string, ClueProgress>;
  selectedPlayerId: PlayerId | null;
  onSelectPlayer: (id: PlayerId) => void;
  onAttemptResolved: (payload: {
    clueId: string;
    playerId: PlayerId;
    outcome: 'correct' | 'wrong' | 'burned';
    nextProgress: ClueProgress;
  }) => void;
}

export function Round2Crossword({
  players,
  progress,
  selectedPlayerId,
  onSelectPlayer,
  onAttemptResolved,
}: Round2CrosswordProps) {
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'info' | 'success' | 'warn' | 'burned';
    text: string;
  } | null>(null);
  const [shakeBuzzers, setShakeBuzzers] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const grid = useMemo(() => buildCrosswordGrid(CROSSWORD_CLUES), []);
  const clueMap = useMemo(() => new Map(CROSSWORD_CLUES.map((c) => [c.id, c])), []);
  const acrossClues = useMemo(
    () => CROSSWORD_CLUES.filter((c) => c.direction === 'across'),
    []
  );
  const downClues = useMemo(
    () => CROSSWORD_CLUES.filter((c) => c.direction === 'down'),
    []
  );

  const selectedClue: CrosswordClue | null = selectedClueId
    ? clueMap.get(selectedClueId) ?? null
    : null;

  const selectedClueCoordKeys = useMemo(() => {
    if (!selectedClue) return new Set<string>();
    return new Set(getClueCoords(selectedClue).map((p) => `${p.r},${p.c}`));
  }, [selectedClue]);

  // Keyboard shortcuts 1 / 2 / 3 to buzz in (when modal is closed)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedClueId && e.key === 'Escape') {
        e.stopPropagation();
        setSelectedClueId(null);
        setDraft('');
        setModalError(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === '1') {
        sound.buzzer('A');
        onSelectPlayer('A');
        setNotice(null);
      } else if (e.key === '2') {
        sound.buzzer('B');
        onSelectPlayer('B');
        setNotice(null);
      } else if (e.key === '3') {
        sound.buzzer('C');
        onSelectPlayer('C');
        setNotice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onSelectPlayer, selectedClueId]);

  useEffect(() => {
    if (selectedClueId && selectedPlayerId) {
      inputRef.current?.focus();
    }
  }, [selectedClueId, selectedPlayerId]);

  const triggerBuzzerReminder = () => {
    sound.click();
    setNotice({
      tone: 'info',
      text: 'Tekan tombol warna peserta (Merah, Biru, atau Kuning) terlebih dahulu sebelum memilih nomor soal.',
    });
    setShakeBuzzers(true);
    window.setTimeout(() => setShakeBuzzers(false), 320);
  };

  const handleBuzzIn = (id: PlayerId) => {
    sound.buzzer(id);
    onSelectPlayer(id);
    setNotice(null);
  };

  const handlePickClue = (clueId: string) => {
    const state = progress[clueId];
    if (!state || state.status !== 'open') return;
    if (!selectedPlayerId) {
      triggerBuzzerReminder();
      return;
    }
    sound.click();
    setSelectedClueId(clueId);
    setDraft('');
    setModalError(null);
    setNotice(null);
  };

  const handleGridCellClick = (clueIds: string[]) => {
    const openIds = clueIds.filter((id) => progress[id]?.status === 'open');
    if (openIds.length === 0) return;
    if (!selectedPlayerId) {
      triggerBuzzerReminder();
      return;
    }
    const nextId =
      selectedClueId && openIds.includes(selectedClueId) && openIds.length > 1
        ? openIds.find((id) => id !== selectedClueId)!
        : openIds[0];
    handlePickClue(nextId);
  };

  const handleCloseModal = () => {
    setSelectedClueId(null);
    setDraft('');
    setModalError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayerId || !selectedClue) return;
    const current = progress[selectedClue.id];
    const player = players.find((p) => p.id === selectedPlayerId)!;
    const cleaned = normalizeAnswer(draft);
    if (cleaned.length < selectedClue.answer.length) {
      setModalError(
        `Jawaban nomor ${selectedClue.number} harus terdiri dari ${selectedClue.answer.length} huruf.`
      );
      return;
    }

    const result = submitCrosswordAttempt(selectedClue, current, selectedPlayerId, cleaned);
    if (result.outcome === 'ignored') return;

    if (result.outcome === 'correct') {
      sound.correct();
      setNotice({
        tone: 'success',
        text: `Benar! ${player.name} menjawab ${selectedClue.answer} (+100 poin).`,
      });
    } else if (result.outcome === 'wrong') {
      sound.wrong();
      setNotice({
        tone: 'warn',
        text: `Salah! ${player.name} dikurangi 50 poin (−50). Nomor ${selectedClue.number} tersisa 1 kesempatan.`,
      });
    } else if (result.outcome === 'burned') {
      sound.burned();
      setNotice({
        tone: 'burned',
        text: `Soal nomor ${selectedClue.number} HANGUS (2× salah). ${player.name} −50 poin. Jawaban: ${selectedClue.answer}.`,
      });
    }

    setSelectedClueId(null);
    setDraft('');
    setModalError(null);
    onAttemptResolved({
      clueId: selectedClue.id,
      playerId: selectedPlayerId,
      outcome: result.outcome,
      nextProgress: result.nextProgress,
    });
  };

  const remainingClues = Object.values(progress).filter((p) => p.status === 'open').length;
  const solvedClues = Object.values(progress).filter((p) => p.status === 'solved').length;
  const burnedClues = Object.values(progress).filter((p) => p.status === 'burned').length;
  const activePlayerObj = selectedPlayerId
    ? players.find((p) => p.id === selectedPlayerId) ?? null
    : null;
  const activeTheme = selectedPlayerId ? PLAYER_THEMES[selectedPlayerId] : null;

  return (
    <div
      data-testid="round2-stage"
      className="flex-1 min-h-0 bg-[#F4F6F9] px-4 sm:px-6 py-3 overflow-y-auto lg:overflow-hidden"
    >
      {/* Single-screen fit layout: crossword grid left, buzzer + all 10 clues right */}
      <div className="max-w-[1400px] mx-auto h-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(440px,1.04fr)] gap-4 items-stretch min-h-0">
        {/* LEFT: Full-Height Self-Fitting 11x11 Crossword Board */}
        <section
          aria-label="Papan teka-teki silang"
          className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between min-h-0"
        >
          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-600 shrink-0 pb-2">
            <span className="font-semibold text-slate-900">
              Papan Teka-Teki Silang · Pengetahuan Umum
            </span>
            <span className="font-mono tabular-nums text-xs whitespace-nowrap">
              Terjawab {solvedClues} · Hangus {burnedClues} · Sisa {remainingClues}
            </span>
          </div>

          {/* Square grid constrained by both width and remaining viewport height so it NEVER clips or scrolls */}
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div
              className="grid aspect-square h-full max-h-[min(100%,calc(100vh-178px))] w-auto max-w-full gap-1 rounded-xl bg-slate-200/80 p-2 border border-slate-300"
              style={{
                gridTemplateColumns: `repeat(${CROSSWORD_SIZE}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${CROSSWORD_SIZE}, minmax(0, 1fr))`,
              }}
            >
              {grid.flat().map((cell) => {
                const key = `${cell.row}-${cell.col}`;
                if (!cell.letter) {
                  return (
                    <div
                      key={key}
                      aria-hidden="true"
                      className="rounded-md bg-slate-300/45"
                    />
                  );
                }

                const state = isCellRevealed(cell, progress);
                const isHighlighted = selectedClueCoordKeys.has(`${cell.row},${cell.col}`);
                const hasOpenClue = cell.clueIds.some((id) => progress[id]?.status === 'open');
                const ownerTheme = state.owner ? PLAYER_THEMES[state.owner] : null;

                let tileClass = 'bg-white border-slate-400 text-slate-900';
                if (state.burnedOnly) {
                  tileClass = 'burned-cell-pattern border-slate-400 text-slate-600';
                } else if (state.revealed && ownerTheme) {
                  tileClass = `${ownerTheme.bgSoft} ${ownerTheme.border} text-slate-950`;
                }
                if (isHighlighted && activeTheme) {
                  tileClass = `bg-amber-50 ${activeTheme.borderStrong} ring-2 ${activeTheme.ring} text-slate-950`;
                }

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!hasOpenClue}
                    onClick={() => handleGridCellClick(cell.clueIds)}
                    aria-label={`Kotak ${cell.number ? `nomor ${cell.number}` : `baris ${cell.row + 1} kolom ${cell.col + 1}`}${
                      state.burnedOnly
                        ? `, hangus huruf ${cell.letter}`
                        : state.revealed
                          ? `, terjawab huruf ${cell.letter}`
                          : ', belum terjawab'
                    }`}
                    className={`relative flex items-center justify-center rounded-md border font-display text-sm sm:text-lg lg:text-xl font-extrabold uppercase transition-colors duration-100 ${tileClass} ${
                      hasOpenClue ? 'cursor-pointer hover:border-slate-900' : 'cursor-default'
                    }`}
                  >
                    {cell.number !== null && (
                      <span className="absolute top-0.5 left-1 font-mono text-[9px] sm:text-[10px] font-bold leading-none text-slate-500">
                        {cell.number}
                      </span>
                    )}
                    {state.revealed ? cell.letter : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-500 shrink-0">
            <span>Benar: +100 poin</span>
            <span aria-hidden="true">·</span>
            <span>Salah: −50 poin</span>
            <span aria-hidden="true">·</span>
            <span>2× salah: Hangus (abu-abu)</span>
          </div>
        </section>

        {/* RIGHT: Compact Single-Row Buzzer Bar + Spacious Full 10-Clue List */}
        <section className="flex flex-col gap-2.5 min-w-0 min-h-0">
          {/* Step 1: Compact Participant Buzzer Strip */}
          <div
            className={`rounded-xl bg-white border border-slate-200 px-3 py-2 shadow-sm shrink-0 ${
              shakeBuzzers ? 'animate-shake-x' : ''
            }`}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <span className="font-display text-xs font-bold text-slate-700 whitespace-nowrap shrink-0 mr-0.5">
                Peserta:
              </span>
              <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-0">
                {PLAYER_ORDER.map((pid) => {
                  const player = players.find((p) => p.id === pid)!;
                  const theme = PLAYER_THEMES[pid];
                  const isSelected = selectedPlayerId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`buzzer-${pid}`}
                      aria-pressed={isSelected}
                      aria-label={`${player.name} (${theme.colorName})`}
                      onClick={() => handleBuzzIn(pid)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 border font-bold text-xs transition-colors duration-100 cursor-pointer h-9 whitespace-nowrap min-w-0 ${
                        isSelected
                          ? `${theme.bgSolid} ${theme.borderStrong} ${theme.textOnSolid} shadow-sm`
                          : `${theme.bgSoft} ${theme.border} ${theme.text} hover:brightness-95`
                      }`}
                    >
                      <span className="truncate">{player.name}</span>
                      <span className="font-mono text-[10px] opacity-80 shrink-0">
                        [{theme.keyHint}]
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {notice && (
              <p
                role="status"
                className={`mt-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold leading-tight ${
                  notice.tone === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : notice.tone === 'warn'
                      ? 'bg-amber-50 text-amber-900 border border-amber-300'
                      : notice.tone === 'burned'
                        ? 'bg-slate-200 text-slate-800 border border-slate-300'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {notice.text}
              </p>
            )}
          </div>

          {/* Step 2: Across & Down Clue Lists (All 10 visible upfront in full; clicking opens pop-up) */}
          <div className="flex-1 min-h-0 rounded-2xl bg-white border border-slate-200 px-3.5 py-3 shadow-sm flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Daftar Soal Teka-Teki Silang
              </h2>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                {activePlayerObj
                  ? `Aktif: ${activePlayerObj.name} · klik soal`
                  : 'Pilih peserta, lalu klik soal'}
              </span>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: 'Mendatar', items: acrossClues },
                { title: 'Menurun', items: downClues },
              ].map((group) => (
                <div key={group.title} className="flex flex-col min-h-0">
                  <h3 className="text-xs font-bold text-slate-500 pb-1 mb-1.5 border-b border-slate-200 shrink-0">
                    {group.title}
                  </h3>
                  <div className="flex-1 min-h-0 grid grid-rows-5 gap-1.5">
                    {group.items.map((clue) => {
                      const st = progress[clue.id];
                      const isOpen = st.status === 'open';
                      const solver = st.solvedBy
                        ? players.find((p) => p.id === st.solvedBy)
                        : null;

                      return (
                        <button
                          key={clue.id}
                          type="button"
                          disabled={!isOpen}
                          onClick={() => handlePickClue(clue.id)}
                          aria-label={`Soal ${clue.number} ${group.title}: ${clue.clue}`}
                          className={`flex flex-col justify-center w-full rounded-xl px-3 py-2 text-left border transition-colors duration-100 leading-snug min-h-0 ${
                            st.status === 'burned'
                              ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-default'
                              : st.status === 'solved'
                                ? 'bg-emerald-50/75 border-emerald-200 text-slate-700 cursor-default'
                                : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:bg-amber-50/80 hover:border-slate-900 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span className="font-mono text-slate-900">
                              {clue.number}. ({clue.answer.length} huruf)
                            </span>
                            {st.status === 'open' && (
                              <span
                                className={`text-[11px] tabular-nums ${
                                  st.wrongAttempts === 1
                                    ? 'text-amber-700 font-bold'
                                    : 'text-slate-400'
                                }`}
                              >
                                {st.wrongAttempts === 1 ? 'Sisa 1' : '2/2'}
                              </span>
                            )}
                            {st.status === 'solved' && solver && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-bold truncate">
                                <Check className="h-3 w-3 shrink-0" />
                                {solver.name}
                              </span>
                            )}
                            {st.status === 'burned' && (
                              <span className="text-[11px] font-bold text-slate-500 truncate">
                                Hangus · {clue.answer}
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 text-xs xl:text-[13px] ${
                              st.status === 'burned' ? 'line-through' : ''
                            }`}
                          >
                            {clue.clue}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Full-Screen Centered Single-View Answer Pop-up Modal */}
      {selectedClue && selectedPlayerId && activePlayerObj && activeTheme && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crossword-modal-title"
          data-testid="crossword-answer-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/72 p-4 sm:p-6"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-2xl animate-pop-in"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerEmblem playerId={selectedPlayerId} size={38} />
                <div className="min-w-0">
                  <div className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                    {activePlayerObj.name} ({activeTheme.colorName})
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500">
                    Soal {selectedClue.number}{' '}
                    {selectedClue.direction === 'across' ? 'Mendatar' : 'Menurun'} ·{' '}
                    {selectedClue.topic} · {selectedClue.answer.length} huruf
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`text-xs sm:text-sm font-bold tabular-nums ${
                    progress[selectedClue.id].wrongAttempts === 1
                      ? 'text-red-700'
                      : 'text-slate-600'
                  }`}
                >
                  Sisa {ROUND2_MAX_WRONG - progress[selectedClue.id].wrongAttempts} kesempatan
                </span>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Tutup jendela soal"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Large Classroom-Readable Clue Prompt */}
            <h2
              id="crossword-modal-title"
              className="mt-6 text-center font-display text-2xl sm:text-3xl font-extrabold leading-snug text-slate-950 text-balance"
            >
              {selectedClue.clue}
            </h2>

            {/* Prominent Tactile Crossword Letter Boxes (with crossing letter hints) */}
            <div
              className="mt-7 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
              aria-hidden="true"
            >
              {getClueCoords(selectedClue).map(({ r, c, index }) => {
                const meta = grid[r][c];
                const rev = isCellRevealed(meta, progress);
                const typedChar = normalizeAnswer(draft)[index] ?? '';
                return (
                  <div
                    key={index}
                    className={`flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-xl border-2 font-mono text-2xl sm:text-3xl font-extrabold uppercase transition-colors duration-100 ${
                      typedChar
                        ? `${activeTheme.bgSolid} ${activeTheme.borderStrong} ${activeTheme.textOnSolid}`
                        : rev.revealed
                          ? 'bg-slate-100 border-slate-400 text-slate-500'
                          : 'bg-slate-50 border-slate-300 text-slate-400'
                    }`}
                  >
                    {typedChar || (rev.revealed ? meta.letter : '')}
                  </div>
                );
              })}
            </div>

            <p className="mt-2.5 text-center text-xs text-slate-500">
              Benar +100 poin · Salah −50 poin · 2× salah hangus
            </p>

            {/* Input Field & Actions */}
            <div className="mt-6">
              <label htmlFor="crossword-answer-input" className="sr-only">
                Ketik jawaban untuk soal nomor {selectedClue.number}
              </label>
              <input
                ref={inputRef}
                id="crossword-answer-input"
                type="text"
                autoComplete="off"
                maxLength={selectedClue.answer.length}
                value={draft}
                onChange={(e) => {
                  setDraft(normalizeAnswer(e.target.value));
                  if (modalError) setModalError(null);
                }}
                placeholder={`Ketik ${selectedClue.answer.length} huruf lalu tekan Enter...`}
                className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-3.5 text-center font-mono text-xl font-bold tracking-[0.28em] uppercase text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
              {modalError && (
                <p role="alert" className="mt-2 text-center text-xs sm:text-sm font-semibold text-red-700">
                  {modalError}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm sm:text-base font-bold transition-colors cursor-pointer ${activeTheme.bgSolid} ${activeTheme.bgSolidHover} ${activeTheme.textOnSolid}`}
              >
                <Send className="h-4.5 w-4.5" />
                Jawab
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
