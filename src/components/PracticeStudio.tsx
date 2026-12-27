import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Heart,
  Lightbulb,
  RotateCcw,
  Timer,
  Trophy,
} from 'lucide-react';
import type {
  AutoRampConfig,
  FunkLesson,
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
  lesson: FunkLesson;
  totalLessonCount: number;
  isCompleted: boolean;
  isFavorite: boolean;
  personalBestBpm?: number;
  prevLesson?: FunkLesson;
  nextLesson?: FunkLesson;
  onBack: () => void;
  onSelectLesson: (lesson: FunkLesson) => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
  onSavePersonalBest: (bpm: number) => void;
  onLogSession: (params: { durationSec: number; maxBpm: number; markCompleted: boolean }) => void;
}

export function PracticeStudio({
  engine,
  lesson,
  totalLessonCount,
  isCompleted,
  isFavorite,
  personalBestBpm,
  prevLesson,
  nextLesson,
  onBack,
  onSelectLesson,
  onToggleCompleted,
  onToggleFavorite,
  onSavePersonalBest,
  onLogSession,
}: PracticeStudioProps) {
  const pillar = PILLAR_MAP[lesson.pillar];

  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(lesson.targetBpm);
  const [sound, setSound] = useState<MetronomeSound>('funk-kit');
  const [subdivision, setSubdivision] = useState<SubdivisionMode>(lesson.recommendedSubdivision);
  const [swingAmount, setSwingAmount] = useState<number>(lesson.swingDefault ?? 0);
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

  // Single-lesson elapsed practice timer (counts up while playing; never auto-jumps away)
  const [elapsedSec, setElapsedSec] = useState(0);
  const [justMasteredBanner, setJustMasteredBanner] = useState(false);
  const [pbSavedToast, setPbSavedToast] = useState(false);
  const maxBpmReachedRef = useRef(lesson.targetBpm);

  // Reset studio state cleanly whenever the active single lesson changes
  useEffect(() => {
    engine.stop();
    setIsPlaying(false);
    setElapsedSec(0);
    setJustMasteredBanner(false);
    setPbSavedToast(false);
    setLoopBarIndex(null);
    setActiveBarIndex(0);
    setActiveSlotIndex(-1);
    lastVisualRef.current = { bar: 0, slot: -1 };

    const nextSwing = lesson.swingDefault ?? 0;
    setBpm(lesson.targetBpm);
    setSubdivision(lesson.recommendedSubdivision);
    setSwingAmount(nextSwing);
    engine.setMeasures(lesson.measures);
    engine.setLoopBarIndex(null);
    engine.setBpm(lesson.targetBpm);
    engine.setSubdivision(lesson.recommendedSubdivision);
    engine.setSwing(nextSwing);
    maxBpmReachedRef.current = lesson.targetBpm;
  }, [engine, lesson]);

  // Bind audio engine callbacks and live mix parameters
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

  // 1-second elapsed timer while playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const flushSessionIfPracticed = useCallback(() => {
    if (elapsedSec >= 15) {
      onLogSession({
        durationSec: elapsedSec,
        maxBpm: Math.max(maxBpmReachedRef.current, bpm),
        markCompleted: false,
      });
    }
  }, [elapsedSec, bpm, onLogSession]);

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

  const handleMasteryClick = useCallback(() => {
    if (!isCompleted) {
      if (elapsedSec >= 5) {
        onLogSession({
          durationSec: elapsedSec,
          maxBpm: Math.max(maxBpmReachedRef.current, bpm),
          markCompleted: true,
        });
      } else {
        onToggleCompleted();
      }
      setJustMasteredBanner(true);
    } else {
      onToggleCompleted();
      setJustMasteredBanner(false);
    }
  }, [isCompleted, elapsedSec, bpm, onLogSession, onToggleCompleted]);

  const handleSavePb = () => {
    onSavePersonalBest(bpm);
    setPbSavedToast(true);
    window.setTimeout(() => setPbSavedToast(false), 1800);
  };

  const handleNavigateLesson = useCallback(
    (target: FunkLesson) => {
      engine.stop();
      setIsPlaying(false);
      flushSessionIfPracticed();
      onSelectLesson(target);
    },
    [engine, flushSessionIfPracticed, onSelectLesson]
  );

  const handleBackClick = useCallback(() => {
    engine.stop();
    setIsPlaying(false);
    flushSessionIfPracticed();
    onBack();
  }, [engine, flushSessionIfPracticed, onBack]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        void handleRestart();
      } else if (e.key === 'c' || e.key === 'C') {
        handleMasteryClick();
      } else if (e.key === 'ArrowRight' && nextLesson) {
        handleNavigateLesson(nextLesson);
      } else if (e.key === 'ArrowLeft' && prevLesson) {
        handleNavigateLesson(prevLesson);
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

  const recPct = Math.min(100, (elapsedSec / Math.max(1, lesson.recommendedDurationSec)) * 100);

  return (
    <div className="space-y-5">
      {/* Focused Single-Lesson Header */}
      <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-xl sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={handleBackClick}
              className="mt-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#2d263d] bg-[#120f18] px-2.5 font-mono text-[11px] font-semibold text-[#b4a7ca] transition hover:border-orange-500/50 hover:text-white"
              title="Back to Lessons"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lessons</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#231d30] px-2 py-0.5 font-mono text-[10px] font-bold text-orange-200 tabular-nums">
                  Lesson #{lesson.lessonNumber} of {totalLessonCount}
                </span>
                <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${pillar.badgeClass}`}>
                  {pillar.shortLabel}
                </span>
                <span className="font-mono text-[10px] text-[#9b8db2]">
                  {lesson.moduleId} · {lesson.moduleTitle} ({lesson.partNumber}/4)
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {lesson.title}
                </h2>
                <span className="rounded-md border border-[#2d263d] bg-[#110e17] px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
                  {lesson.chordSummary}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#9b8db2]">
                <span className="text-amber-400 tracking-tighter" title={`Difficulty ${lesson.difficulty}/4`}>
                  {'★'.repeat(lesson.difficulty)}
                  <span className="text-[#39304a]">{'★'.repeat(4 - lesson.difficulty)}</span>
                </span>
                <span>{lesson.focusTag}</span>
                <span>·</span>
                <span className="text-[#cfc6de]">Target {lesson.targetBpm} BPM</span>
                <span>·</span>
                <span>{lesson.keyCenter}</span>
                {lesson.swingDefault ? (
                  <span className="rounded border border-purple-400/35 bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-200">
                    SWING {Math.round(lesson.swingDefault * 100)}%
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Primary Single-Lesson Actions: Mastery Toggle, Prev/Next, Timer, PB, Save */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Prominent Check-Off Toggle */}
            <button
              type="button"
              onClick={handleMasteryClick}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                isCompleted
                  ? 'bg-emerald-500 text-[#0e0c12] shadow-[0_0_20px_rgba(52,211,153,0.4)] hover:bg-emerald-400'
                  : 'border border-emerald-400/55 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/25'
              }`}
              title="Check off this lesson as mastered (C)"
            >
              {isCompleted ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  Mastered
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" />
                  Mark as Mastered
                </>
              )}
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-[#2c253b] bg-[#110e17] p-0.5">
              <button
                type="button"
                disabled={!prevLesson}
                onClick={() => prevLesson && handleNavigateLesson(prevLesson)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#c5bcd6] transition hover:bg-[#1f1a2b] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                title={prevLesson ? `Previous: ${prevLesson.title} (←)` : 'First lesson'}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!nextLesson}
                onClick={() => nextLesson && handleNavigateLesson(nextLesson)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#c5bcd6] transition hover:bg-[#1f1a2b] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                title={nextLesson ? `Next: ${nextLesson.title} (→)` : 'Last lesson'}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Slim Secondary Bar: Elapsed Focus Timer, Save PB, Favorite */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#231d30] pt-3">
          <div className="flex min-w-[210px] flex-1 items-center gap-3">
            <Timer className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            <div className="flex items-baseline gap-1.5 font-mono text-xs tabular-nums">
              <span className="font-bold text-white">{formatTimeMMSS(elapsedSec)}</span>
              <span className="text-[10px] text-[#7e7194]">
                / rec {formatTimeMMSS(lesson.recommendedDurationSec)}
              </span>
            </div>
            <div className="h-1.5 flex-1 max-w-[220px] overflow-hidden rounded-full bg-[#221c2e]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${recPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => setElapsedSec(0)}
              title="Reset timer"
              className="rounded p-1 text-[#7e7194] transition hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSavePb}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/20"
              title="Save current BPM as personal best for this lesson"
            >
              <Trophy className="h-3 w-3" />
              {pbSavedToast ? 'Saved!' : personalBestBpm ? `PB ${personalBestBpm} BPM` : 'Save PB'}
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#2d263d] bg-[#120f18] text-[#8d80a3] transition hover:text-rose-400"
              title={isFavorite ? 'Remove from saved' : 'Save this lesson'}
            >
              <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Post-Mastery Strip with Next Lesson CTA */}
      {justMasteredBanner && isCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/45 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <span>
              <strong>{lesson.title}</strong> checked off as mastered!
            </span>
          </div>
          {nextLesson ? (
            <button
              type="button"
              onClick={() => handleNavigateLesson(nextLesson)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 font-mono text-xs font-bold text-[#0e0c12] transition hover:bg-emerald-400"
            >
              Next: {nextLesson.title}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBackClick}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/25 px-3 py-1.5 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/35"
            >
              Back to All Lessons
            </button>
          )}
        </div>
      )}

      {/* Single-Lesson Coaching Tip */}
      <div className="flex items-start gap-3 rounded-xl border border-[#2c253b] bg-[#171320] px-4 py-3">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="text-xs leading-relaxed text-[#cfc6de]">
          <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Focus Cue:
          </span>
          {lesson.coachingTip}
        </div>
      </div>

      {/* Main Responsive Practice Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[370px_1fr]">
        <PendulumMetronome
          engine={engine}
          bpm={bpm}
          targetBpm={lesson.targetBpm}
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
            measures={lesson.measures}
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
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">C</kbd> Toggle Mastered
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">←/→</kbd> Prev/Next
            </span>
            <span>
              <kbd className="rounded border border-[#342c45] bg-[#1c1726] px-1.5 py-0.5 text-[#cfc6de]">R</kbd> Restart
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
