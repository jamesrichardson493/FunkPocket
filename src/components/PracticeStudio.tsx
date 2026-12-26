import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Heart,
  Lightbulb,
  RotateCcw,
  Timer,
  Trophy,
} from 'lucide-react';
import type {
  AutoRampConfig,
  FunkRoutine,
  MetronomeSound,
  SubdivisionMode,
} from '../types/funk';
import type { AudioVisualSnapshot, FunkAudioEngine } from '../audio/FunkAudioEngine';
import { clampBpm, formatTimeMMSS } from '../audio/metronomeMath';
import { PILLAR_MAP } from '../data/routines';
import { PendulumMetronome } from './PendulumMetronome';
import { GuitarProTabView } from './GuitarProTabView';

interface PracticeStudioProps {
  engine: FunkAudioEngine;
  routine: FunkRoutine;
  isFavorite: boolean;
  personalBestBpm?: number;
  onBack: () => void;
  onToggleFavorite: () => void;
  onLogSession: (params: { durationSec: number; maxBpm: number; completedFull: boolean }) => void;
  onSavePersonalBest: (bpm: number) => void;
}

export function PracticeStudio({
  engine,
  routine,
  isFavorite,
  personalBestBpm,
  onBack,
  onToggleFavorite,
  onLogSession,
  onSavePersonalBest,
}: PracticeStudioProps) {
  const [stageIdx, setStageIdx] = useState(0);
  const stage = routine.stages[stageIdx];
  const pillar = PILLAR_MAP[routine.pillar];

  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(stage.targetBpm);
  const [sound, setSound] = useState<MetronomeSound>('funk-kit');
  const [subdivision, setSubdivision] = useState<SubdivisionMode>(stage.recommendedSubdivision);
  const [swingAmount, setSwingAmount] = useState<number>(routine.swingDefault ?? 0);
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [autoRamp, setAutoRamp] = useState<AutoRampConfig>({
    enabled: false,
    bpmStep: 2,
    everyBars: 4,
  });
  const [enableGuitarRef, setEnableGuitarRef] = useState(true);
  const [metronomeVolume, setMetronomeVolume] = useState(0.78);
  const [guitarVolume, setGuitarVolume] = useState(0.74);
  const [loopBarIndex, setLoopBarIndex] = useState<number | null>(null);

  // Active playhead state (only updated when bar or slot actually changes)
  const [activeBarIndex, setActiveBarIndex] = useState(0);
  const [activeSlotIndex, setActiveSlotIndex] = useState(-1);
  const lastVisualRef = useRef<{ bar: number; slot: number }>({ bar: 0, slot: -1 });

  // 10-minute progressive session timer state
  const [stageElapsedSec, setStageElapsedSec] = useState(0);
  const [totalElapsedSec, setTotalElapsedSec] = useState(0);
  const [autoAdvanceStage, setAutoAdvanceStage] = useState(true);
  const [sessionCompletedBanner, setSessionCompletedBanner] = useState(false);
  const [pbSavedToast, setPbSavedToast] = useState(false);
  const maxBpmReachedRef = useRef(stage.targetBpm);
  const loggedCompleteRef = useRef(false);

  const totalRoutineSec = routine.stages.reduce((acc, s) => acc + s.durationSec, 0);

  // Sync audio engine configuration when stage or routine changes
  useEffect(() => {
    engine.setMeasures(stage.measures);
    engine.setLoopBarIndex(null);
    setLoopBarIndex(null);
    setBpm(stage.targetBpm);
    setSubdivision(stage.recommendedSubdivision);
    engine.setBpm(stage.targetBpm);
    engine.setSubdivision(stage.recommendedSubdivision);
    engine.setSwing(swingAmount);
    maxBpmReachedRef.current = Math.max(maxBpmReachedRef.current, stage.targetBpm);
  }, [engine, stage, swingAmount]);

  // Reset full state on routine change
  useEffect(() => {
    engine.stop();
    setIsPlaying(false);
    setStageIdx(0);
    setStageElapsedSec(0);
    setTotalElapsedSec(0);
    setSwingAmount(routine.swingDefault ?? 0);
    setSessionCompletedBanner(false);
    loggedCompleteRef.current = false;
    maxBpmReachedRef.current = routine.stages[0].targetBpm;
  }, [engine, routine]);

  // Bind audio engine callbacks
  useEffect(() => {
    engine.setCallbacks({
      onBpmAutoRamp: (newBpm) => {
        setBpm(newBpm);
        maxBpmReachedRef.current = Math.max(maxBpmReachedRef.current, newBpm);
      },
    });
    engine.setSound(sound);
    engine.setEnableGuitarRef(enableGuitarRef);
    engine.setCountInEnabled(countInEnabled);
    engine.setAutoRamp(autoRamp);
    engine.setMetronomeVolume(metronomeVolume);
    engine.setGuitarVolume(guitarVolume);
  }, [
    engine,
    sound,
    enableGuitarRef,
    countInEnabled,
    autoRamp,
    metronomeVolume,
    guitarVolume,
  ]);

  // 1-second session countdown timer tied to playback
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setTotalElapsedSec((prev) => Math.min(totalRoutineSec, prev + 1));
      setStageElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= stage.durationSec && autoAdvanceStage) {
          if (stageIdx < routine.stages.length - 1) {
            setStageIdx(stageIdx + 1);
            return 0;
          } else if (!loggedCompleteRef.current) {
            loggedCompleteRef.current = true;
            setSessionCompletedBanner(true);
            onLogSession({
              durationSec: totalRoutineSec,
              maxBpm: maxBpmReachedRef.current,
              completedFull: true,
            });
            return stage.durationSec;
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, autoAdvanceStage, stageIdx, stage.durationSec, routine.stages.length, totalRoutineSec, onLogSession]);

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
      setActiveSlotIndex(-1);
      lastVisualRef.current = { bar: 0, slot: -1 };
    } else {
      await engine.start({ bpm });
      setIsPlaying(true);
    }
  }, [engine, isPlaying, bpm]);

  const handleRestart = useCallback(async () => {
    await engine.restartExercise(false);
    setIsPlaying(true);
  }, [engine]);

  const handleBpmChange = useCallback(
    (next: number) => {
      const clamped = clampBpm(next);
      setBpm(clamped);
      engine.setBpm(clamped);
      maxBpmReachedRef.current = Math.max(maxBpmReachedRef.current, clamped);
    },
    [engine]
  );

  const handleSelectStage = (idx: number) => {
    setStageIdx(idx);
    setStageElapsedSec(0);
    const target = routine.stages[idx];
    setBpm(target.targetBpm);
    setSubdivision(target.recommendedSubdivision);
    engine.setMeasures(target.measures);
    engine.setLoopBarIndex(null);
    engine.setBpm(target.targetBpm);
    engine.setSubdivision(target.recommendedSubdivision);
    setLoopBarIndex(null);
    maxBpmReachedRef.current = Math.max(maxBpmReachedRef.current, target.targetBpm);
  };

  const handleLoopBarChange = (barIdx: number | null) => {
    setLoopBarIndex(barIdx);
    engine.setLoopBarIndex(barIdx);
  };

  const handleVisualFrame = useCallback((snap: AudioVisualSnapshot) => {
    const nextBar = snap.currentBarIndex;
    const nextSlot = snap.isRunning && !snap.isCountIn ? snap.currentSlotIndex : -1;
    if (nextBar !== lastVisualRef.current.bar || nextSlot !== lastVisualRef.current.slot) {
      lastVisualRef.current = { bar: nextBar, slot: nextSlot };
      setActiveBarIndex(nextBar);
      setActiveSlotIndex(nextSlot);
    }
  }, []);

  const handleLogComplete = () => {
    loggedCompleteRef.current = true;
    setSessionCompletedBanner(true);
    onLogSession({
      durationSec: Math.max(totalElapsedSec, 60),
      maxBpm: Math.max(maxBpmReachedRef.current, bpm),
      completedFull: true,
    });
  };

  const handleSavePb = () => {
    onSavePersonalBest(bpm);
    setPbSavedToast(true);
    window.setTimeout(() => setPbSavedToast(false), 1800);
  };

  const handleBackClick = () => {
    engine.stop();
    setIsPlaying(false);
    if (totalElapsedSec >= 30 && !loggedCompleteRef.current) {
      onLogSession({
        durationSec: totalElapsedSec,
        maxBpm: maxBpmReachedRef.current,
        completedFull: false,
      });
    }
    onBack();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        void handleRestart();
      } else if (e.key === 'ArrowRight') {
        if (stageIdx < routine.stages.length - 1) handleSelectStage(stageIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        if (stageIdx > 0) handleSelectStage(stageIdx - 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleBpmChange(bpm + 2);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleBpmChange(bpm - 2);
      } else if (e.key === 'g' || e.key === 'G') {
        setEnableGuitarRef((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        setSound((prev) => (prev === 'muted' ? 'funk-kit' : 'muted'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const stageRemainingSec = Math.max(0, stage.durationSec - stageElapsedSec);
  const totalRemainingSec = Math.max(0, totalRoutineSec - totalElapsedSec);
  const overallProgressPct = Math.min(100, (totalElapsedSec / totalRoutineSec) * 100);

  return (
    <div className="space-y-5">
      {/* Top Studio Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-xl lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={handleBackClick}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2d263d] bg-[#120f18] text-[#b4a7ca] transition hover:border-orange-500/50 hover:text-white"
            title="Back to Library"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#231d30] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                {routine.id}
              </span>
              <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${pillar.badgeClass}`}>
                {pillar.shortLabel}
              </span>
              <span className="font-mono text-[11px] text-[#9b8db2]">
                {routine.keyCenter} · <span className="text-cyan-200">{routine.chordSummary}</span>
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-white">{routine.title}</h2>
          </div>
        </div>

        {/* 10:00 Session Timer + Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-3 rounded-xl border border-[#2c253b] bg-[#110e17] px-3.5 py-2">
            <Timer className="h-4 w-4 text-orange-400" />
            <div>
              <div className="font-mono text-base font-bold leading-none text-white tabular-nums">
                {formatTimeMMSS(totalRemainingSec)}
                <span className="ml-1.5 text-[10px] font-normal text-[#7e7194]">/ 10:00</span>
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#8d80a3] tabular-nums">
                Stage {stage.stageNumber}: {formatTimeMMSS(stageRemainingSec)} left
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStageElapsedSec(0);
                setTotalElapsedSec(0);
                setSessionCompletedBanner(false);
              }}
              title="Reset 10:00 timer"
              className="rounded-md p-1 text-[#7e7194] transition hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutoAdvanceStage((v) => !v)}
            className={`rounded-xl border px-2.5 py-2 font-mono text-[10px] font-semibold transition ${
              autoAdvanceStage
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                : 'border-[#2c253b] bg-[#110e17] text-[#8d80a3] hover:text-white'
            }`}
            title="Automatically advance to next stage when timer finishes"
          >
            Auto-Next
          </button>

          <button
            type="button"
            onClick={handleSavePb}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 font-mono text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/20"
            title="Save current BPM as personal best"
          >
            <Trophy className="h-3.5 w-3.5" />
            {pbSavedToast ? 'Saved!' : personalBestBpm ? `PB ${personalBestBpm}` : 'Save PB'}
          </button>

          <button
            type="button"
            onClick={onToggleFavorite}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2d263d] bg-[#120f18] text-[#8d80a3] transition hover:text-rose-400"
            title="Toggle favorite"
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleLogComplete}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 font-mono text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/45 transition hover:bg-emerald-500/30"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Complete
          </button>
        </div>
      </div>

      {/* Completion Banner */}
      {sessionCompletedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/45 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            Routine complete! Logged to your practice history (peak {Math.max(maxBpmReachedRef.current, bpm)} BPM).
          </div>
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/25 px-3 py-1 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/35"
          >
            Next Routine <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4-Stage Progressive Difficulty Strip */}
      <div className="space-y-2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1e1928]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-cyan-400 transition-all duration-500"
            style={{ width: `${Math.max(overallProgressPct, ((stageIdx + 1) / 4) * 2)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {routine.stages.map((s, idx) => {
            const isCurrent = idx === stageIdx;
            const isPast = idx < stageIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectStage(idx)}
                className={`rounded-xl border p-3 text-left transition ${
                  isCurrent
                    ? 'border-orange-500/65 bg-gradient-to-br from-[#261b29] to-[#1a1524] shadow-[0_0_20px_rgba(249,115,22,0.14)]'
                    : isPast
                    ? 'border-emerald-500/30 bg-[#15181e] hover:border-emerald-400/50'
                    : 'border-[#251f33] bg-[#14111b] hover:border-[#372e4a]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span
                    className={
                      isCurrent
                        ? 'font-bold text-orange-300'
                        : isPast
                        ? 'font-semibold text-emerald-300'
                        : 'text-[#84779a]'
                    }
                  >
                    STAGE {s.stageNumber} · {formatTimeMMSS(s.durationSec)}
                  </span>
                  <span className="text-amber-400 tracking-tighter">
                    {'★'.repeat(s.difficulty)}
                    <span className="text-[#352d46]">{'★'.repeat(4 - s.difficulty)}</span>
                  </span>
                </div>
                <div className="mt-1 truncate text-sm font-bold text-white">{s.title}</div>
                <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#9b8db2]">
                  <span>{s.focusTag}</span>
                  <span className="font-semibold text-cyan-200 tabular-nums">{s.targetBpm} BPM</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Coaching Tip Callout */}
      <div className="flex items-start gap-3 rounded-xl border border-[#2c253b] bg-[#171320] px-4 py-3">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="text-xs leading-relaxed text-[#cfc6de]">
          <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Stage {stage.stageNumber} Coach:
          </span>
          {stage.coachingTip}
        </div>
      </div>

      {/* Main Responsive Practice Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[370px_1fr]">
        <PendulumMetronome
          engine={engine}
          bpm={bpm}
          targetBpm={stage.targetBpm}
          isPlaying={isPlaying}
          sound={sound}
          subdivision={subdivision}
          swingAmount={swingAmount}
          countInEnabled={countInEnabled}
          autoRamp={autoRamp}
          enableGuitarRef={enableGuitarRef}
          showGuitarControls={true}
          metronomeVolume={metronomeVolume}
          guitarVolume={guitarVolume}
          onTogglePlay={() => void handleTogglePlay()}
          onBpmChange={handleBpmChange}
          onSoundChange={setSound}
          onSubdivisionChange={setSubdivision}
          onSwingChange={(amt) => {
            setSwingAmount(amt);
            engine.setSwing(amt);
          }}
          onToggleCountIn={() => setCountInEnabled((v) => !v)}
          onAutoRampChange={setAutoRamp}
          onToggleGuitarRef={() => setEnableGuitarRef((v) => !v)}
          onMetronomeVolumeChange={setMetronomeVolume}
          onGuitarVolumeChange={setGuitarVolume}
          onRestart={() => void handleRestart()}
          onVisualFrame={handleVisualFrame}
        />

        <div className="space-y-4">
          <GuitarProTabView
            measures={stage.measures}
            activeBarIndex={activeBarIndex}
            activeSlotIndex={activeSlotIndex}
            loopBarIndex={loopBarIndex}
            isPlaying={isPlaying}
            onLoopBarChange={handleLoopBarChange}
            onTogglePlay={() => void handleTogglePlay()}
          />

          {/* Keyboard Shortcuts Strip */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-xl border border-[#221c2e] bg-[#120f18] px-4 py-2 font-mono text-[10px] text-[#7e7194]">
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">Space</kbd> Play/Pause
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">R</kbd> Restart
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">←/→</kbd> Stage
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">↑/↓</kbd> ±2 BPM
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">G</kbd> Guitar Tab
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">M</kbd> Mute Kit
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
