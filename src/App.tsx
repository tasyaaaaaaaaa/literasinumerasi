import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FinalPodiumModal } from './components/FinalPodiumModal';
import { PauseModal } from './components/PauseModal';
import { Round1Puzzle } from './components/Round1Puzzle';
import { Round2Crossword } from './components/Round2Crossword';
import { Round3Space } from './components/Round3Space';
import { RoundSummaryModal } from './components/RoundSummaryModal';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { PLAYER_ORDER } from './game/assets';
import { createInitialCrosswordState, isCrosswordComplete } from './game/crosswordLogic';
import { pickNextTarget } from './game/mathParser';
import { createEmptyBoard } from './game/puzzleLogic';
import { CROSSWORD_CLUES } from './game/questions';
import {
  applyRoundDelta,
  createInitialPlayers,
  ROUND1_DURATION_SECONDS,
  ROUND3_DURATION_SECONDS,
} from './game/scoring';
import { sound } from './game/sound';
import type {
  ClueProgress,
  GamePhase,
  PlayerId,
  PlayerState,
  PuzzleBoard,
  SpaceTarget,
} from './game/types';

function createInitialBoards(): Record<PlayerId, PuzzleBoard> {
  return {
    A: createEmptyBoard(),
    B: createEmptyBoard(),
    C: createEmptyBoard(),
  };
}

function createInitialTargets(): SpaceTarget[] {
  const first = 20;
  const second = pickNextTarget([first]);
  const third = pickNextTarget([first, second]);
  const now = Date.now();
  return [
    { id: 1, slot: 0, value: first, spawnedAt: now },
    { id: 2, slot: 1, value: second, spawnedAt: now },
    { id: 3, slot: 2, value: third, spawnedAt: now },
  ];
}

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const [playerNames, setPlayerNames] = useState<Record<PlayerId, string>>({
    A: 'Peserta A',
    B: 'Peserta B',
    C: 'Peserta C',
  });
  const [phase, setPhase] = useState<GamePhase>(() =>
    shouldAutostart() ? 'round1' : 'title'
  );
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());

  const [players, setPlayers] = useState<PlayerState[]>(() => createInitialPlayers());

  // Round 1 state
  const [boards, setBoards] = useState<Record<PlayerId, PuzzleBoard>>(() =>
    createInitialBoards()
  );
  const [r1TurnIndex, setR1TurnIndex] = useState(0);
  const [puzzleWinnerId, setPuzzleWinnerId] = useState<PlayerId | null>(null);
  const [round1Timer, setRound1Timer] = useState(ROUND1_DURATION_SECONDS);
  const [round1TimeUp, setRound1TimeUp] = useState(false);
  const lastR1TickRef = useRef(ROUND1_DURATION_SECONDS);

  // Round 2 state
  const [crosswordProgress, setCrosswordProgress] = useState<Record<string, ClueProgress>>(() =>
    createInitialCrosswordState(CROSSWORD_CLUES)
  );
  const [r2ActivePlayer, setR2ActivePlayer] = useState<PlayerId | null>(null);

  // Round 3 state
  const [spaceTargets, setSpaceTargets] = useState<SpaceTarget[]>(() => createInitialTargets());
  const nextTargetIdRef = useRef(4);
  const recentTargetsRef = useRef<number[]>([20]);
  const [round3Timer, setRound3Timer] = useState(ROUND3_DURATION_SECONDS);
  const lastTickSecondRef = useRef(ROUND3_DURATION_SECONDS);

  // Frozen snapshot when Round 3 concludes
  const [finalSnapshot, setFinalSnapshot] = useState<PlayerState[] | null>(null);

  const isPlayingPhase = phase === 'round1' || phase === 'round2' || phase === 'round3';
  const currentRound: 1 | 2 | 3 =
    phase === 'round1' || phase === 'summary1'
      ? 1
      : phase === 'round2' || phase === 'summary2'
        ? 2
        : 3;

  // Mirror game state to document.body.dataset.state synchronously
  useEffect(() => {
    let bodyState = 'title';
    if (phase === 'title') bodyState = 'title';
    else if (phase === 'final') bodyState = 'gameover';
    else if (paused) bodyState = 'paused';
    else bodyState = 'playing';
    document.body.dataset.state = bodyState;
  }, [phase, paused]);

  const startNewGame = useCallback(() => {
    sound.click();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setPlayers(createInitialPlayers(playerNames));
    setBoards(createInitialBoards());
    setR1TurnIndex(0);
    setPuzzleWinnerId(null);
    setRound1Timer(ROUND1_DURATION_SECONDS);
    setRound1TimeUp(false);
    lastR1TickRef.current = ROUND1_DURATION_SECONDS;
    setCrosswordProgress(createInitialCrosswordState(CROSSWORD_CLUES));
    setR2ActivePlayer(null);
    const freshTargets = createInitialTargets();
    setSpaceTargets(freshTargets);
    nextTargetIdRef.current = 4;
    recentTargetsRef.current = freshTargets.map((t) => t.value);
    setRound3Timer(ROUND3_DURATION_SECONDS);
    lastTickSecondRef.current = ROUND3_DURATION_SECONDS;
    setFinalSnapshot(null);
    setPaused(false);
    setPhase('round1');
  }, [playerNames]);

  const handleToggleMute = useCallback(() => {
    setMuted(sound.toggleMute());
  }, []);

  const handleChangeName = useCallback((id: PlayerId, name: string) => {
    setPlayerNames((prev) => ({ ...prev, [id]: name }));
  }, []);

  // Global keyboard shortcuts (Title Enter/Space, Mute M, Pause Esc/P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (phase === 'title') {
        if (!isTyping && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          startNewGame();
        } else if (!isTyping && (e.key === 'm' || e.key === 'M')) {
          handleToggleMute();
        }
        return;
      }

      if (e.key === 'Escape' && isPlayingPhase) {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }

      if (!isTyping && (e.key === 'p' || e.key === 'P') && isPlayingPhase) {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }

      if (!isTyping && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, isPlayingPhase, startNewGame, handleToggleMute]);

  // Round 1 15-minute countdown timer
  useEffect(() => {
    if (phase !== 'round1' || paused) return;
    const interval = window.setInterval(() => {
      setRound1Timer((prev) => {
        const next = Math.max(0, prev - 1);
        if (next <= 10 && next > 0 && next !== lastR1TickRef.current) {
          sound.tick(true);
        }
        lastR1TickRef.current = next;
        if (next <= 0) {
          window.clearInterval(interval);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, paused]);

  useEffect(() => {
    if (phase === 'round1' && round1Timer <= 0) {
      setRound1TimeUp(true);
      setPhase('summary1');
    }
  }, [phase, round1Timer]);

  // Round 1 resolution handler
  const handleRound1Resolve = useCallback(
    ({
      playerId,
      isCorrect,
      rewardPoints,
      nextBoard,
      completedBoard,
    }: {
      playerId: PlayerId;
      isCorrect: boolean;
      rewardPoints: number;
      nextBoard: PuzzleBoard;
      completedBoard: boolean;
    }) => {
      setBoards((prev) => ({ ...prev, [playerId]: nextBoard }));
      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== playerId) return p;
          const { nextScore } = applyRoundDelta(p.round1, 1, isCorrect, rewardPoints);
          return {
            ...p,
            round1: nextScore,
            correctCounts: {
              ...p.correctCounts,
              round1: p.correctCounts.round1 + (isCorrect ? 1 : 0),
            },
            finishedPuzzleFirst: p.finishedPuzzleFirst || completedBoard,
          };
        })
      );

      if (completedBoard) {
        setPuzzleWinnerId(playerId);
        setPhase('summary1');
      } else {
        setR1TurnIndex((idx) => (idx + 1) % PLAYER_ORDER.length);
      }
    },
    []
  );

  // Round 2 crossword resolution handler
  const handleRound2Resolve = useCallback(
    ({
      clueId,
      playerId,
      outcome,
      nextProgress,
    }: {
      clueId: string;
      playerId: PlayerId;
      outcome: 'correct' | 'wrong' | 'burned';
      nextProgress: ClueProgress;
    }) => {
      const isCorrect = outcome === 'correct';
      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== playerId) return p;
          const { nextScore } = applyRoundDelta(p.round2, 2, isCorrect);
          return {
            ...p,
            round2: nextScore,
            correctCounts: {
              ...p.correctCounts,
              round2: p.correctCounts.round2 + (isCorrect ? 1 : 0),
            },
          };
        })
      );

      setCrosswordProgress((prev) => {
        const updated = { ...prev, [clueId]: nextProgress };
        if (isCrosswordComplete(updated)) {
          window.setTimeout(() => {
            setPhase('summary2');
          }, 550);
        }
        return updated;
      });

      // Reset buzzer so the next student presses their own color button
      setR2ActivePlayer(null);
    },
    []
  );

  // Round 3 projectile impact handler
  const handleSpaceImpact = useCallback(
    ({
      playerId,
      slot,
      targetId,
      isHit,
    }: {
      playerId: PlayerId;
      slot: 0 | 1 | 2;
      targetId: number;
      isHit: boolean;
    }) => {
      if (isHit) {
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id !== playerId) return p;
            const { nextScore } = applyRoundDelta(p.round3, 3, true);
            return {
              ...p,
              round3: nextScore,
              correctCounts: {
                ...p.correctCounts,
                round3: p.correctCounts.round3 + 1,
              },
            };
          })
        );
      }

      // Whether correct or wrong, replace the hit target with a fresh medium-difficulty number
      setSpaceTargets((prev) => {
        const current = prev.find((t) => t.slot === slot);
        if (!current || current.id !== targetId) return prev;
        const activeValues = prev.map((t) => t.value);
        const nextVal = pickNextTarget(activeValues, recentTargetsRef.current);
        recentTargetsRef.current = [...recentTargetsRef.current.slice(-6), nextVal];
        const nextId = nextTargetIdRef.current++;
        return prev.map((t) =>
          t.slot === slot ? { id: nextId, slot, value: nextVal, spawnedAt: Date.now() } : t
        );
      });
    },
    []
  );

  // Round 3 2-minute countdown timer
  useEffect(() => {
    if (phase !== 'round3' || paused) return;
    const interval = window.setInterval(() => {
      setRound3Timer((prev) => {
        const next = Math.max(0, prev - 1);
        if (next <= 10 && next > 0 && next !== lastTickSecondRef.current) {
          sound.tick(true);
        }
        lastTickSecondRef.current = next;
        if (next <= 0) {
          window.clearInterval(interval);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, paused]);

  // Transition to final podium once Round 3 countdown reaches zero
  useEffect(() => {
    if (phase === 'round3' && round3Timer <= 0) {
      setFinalSnapshot(players);
      setPhase('final');
    }
  }, [phase, round3Timer, players]);

  const handleNextRound = () => {
    sound.click();
    if (phase === 'summary1') {
      setR2ActivePlayer(null);
      setPhase('round2');
    } else if (phase === 'summary2') {
      const freshTargets = createInitialTargets();
      setSpaceTargets(freshTargets);
      nextTargetIdRef.current = 4;
      recentTargetsRef.current = freshTargets.map((t) => t.value);
      setRound3Timer(ROUND3_DURATION_SECONDS);
      lastTickSecondRef.current = ROUND3_DURATION_SECONDS;
      setPhase('round3');
    }
  };

  const handleFinishRoundEarly = () => {
    setPaused(false);
    if (phase === 'round1') {
      setPhase('summary1');
    } else if (phase === 'round2') {
      setPhase('summary2');
    } else if (phase === 'round3') {
      setFinalSnapshot(players);
      setPhase('final');
    }
  };

  const burnedCount = useMemo(
    () => Object.values(crosswordProgress).filter((p) => p.status === 'burned').length,
    [crosswordProgress]
  );

  if (phase === 'title') {
    return (
      <TitleScreen
        playerNames={playerNames}
        onChangeName={handleChangeName}
        onStart={startNewGame}
        muted={muted}
        onToggleMute={handleToggleMute}
      />
    );
  }

  const hudConfig =
    currentRound === 1
      ? {
          title: 'Puzzle Literasi',
          subtitle: '+100 per kotak (maks 1.200) · Timer soal 1 menit · Waktu babak 15 menit',
          activePlayer: PLAYER_ORDER[r1TurnIndex],
          dark: false,
          timer: round1Timer,
        }
      : currentRound === 2
        ? {
            title: 'Teka-Teki Silang',
            subtitle: 'Pengetahuan Umum · Tekan tombol warna lalu pilih nomor · Benar +100 · Salah −50',
            activePlayer: r2ActivePlayer,
            dark: false,
            timer: undefined,
          }
        : {
            title: 'Antariksa Numerasi',
            subtitle: 'Benar +100 · Salah 0 · Waktu 15 menit untuk 3 pemain bersamaan',
            activePlayer: null,
            dark: true,
            timer: round3Timer,
          };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <TopHud
        round={currentRound}
        roundTitle={hudConfig.title}
        roundSubtitle={hudConfig.subtitle}
        players={players}
        activePlayerId={hudConfig.activePlayer}
        darkSurface={hudConfig.dark}
        timerSeconds={hudConfig.timer}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={() => isPlayingPhase && setPaused((prev) => !prev)}
      />

      {(phase === 'round1' || phase === 'summary1') && (
        <Round1Puzzle
          players={players}
          boards={boards}
          activePlayerId={PLAYER_ORDER[r1TurnIndex]}
          paused={paused || phase === 'summary1'}
          onResolveTurn={handleRound1Resolve}
        />
      )}

      {(phase === 'round2' || phase === 'summary2') && (
        <Round2Crossword
          players={players}
          progress={crosswordProgress}
          selectedPlayerId={r2ActivePlayer}
          onSelectPlayer={setR2ActivePlayer}
          onAttemptResolved={handleRound2Resolve}
        />
      )}

      {(phase === 'round3' || phase === 'final') && (
        <Round3Space
          players={players}
          targets={spaceTargets}
          paused={paused || phase === 'final'}
          onShotImpact={handleSpaceImpact}
        />
      )}

      {paused && isPlayingPhase && (
        <PauseModal
          currentRound={currentRound}
          onResume={() => setPaused(false)}
          onFinishRoundEarly={handleFinishRoundEarly}
          onRestart={startNewGame}
          onGoTitle={() => {
            setPaused(false);
            setPhase('title');
          }}
        />
      )}

      {(phase === 'summary1' || phase === 'summary2') && (
        <RoundSummaryModal
          key={phase}
          completedRound={phase === 'summary1' ? 1 : 2}
          players={players}
          puzzleWinnerId={puzzleWinnerId}
          timeUp={phase === 'summary1' && round1TimeUp}
          burnedCount={burnedCount}
          onNextRound={handleNextRound}
        />
      )}

      {phase === 'final' && (
        <FinalPodiumModal
          players={finalSnapshot ?? players}
          onPlayAgain={startNewGame}
          onGoTitle={() => setPhase('title')}
        />
      )}
    </div>
  );
}
