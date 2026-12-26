import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Wand2 } from 'lucide-react';
import type { AutoRampConfig, MetronomeSound, SubdivisionMode } from '../types/funk';
import type { AudioVisualSnapshot, FunkAudioEngine } from '../audio/FunkAudioEngine';
import { clampBpm } from '../audio/metronomeMath';
import { buildMeasure } from '../data/tabDsl';
import { PendulumMetronome } from './PendulumMetronome';
import { GuitarProTabView } from './GuitarProTabView';

interface MetronomeLabViewProps {
  engine: FunkAudioEngine;
}

type PadState = 'accent' | 'chord' | 'chuck' | 'rest';

const LAB_CHORDS = ['E9', 'Am7', 'D9', 'Gm7', 'C13', 'F#m7'] as const;
const PAD_ORDER: PadState[] = ['accent', 'chord', 'chuck', 'rest'];
const COUNT_LABELS = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a'];

const GROOVE_PRESETS: { id: string; label: string; bpm: number; swing: number; pads: PadState[] }[] = [
  {
    id: 'one-and-a',
    label: 'Classic 1 & a',
    bpm: 92,
    swing: 0,
    pads: [
      'accent', 'rest', 'chord', 'chord',
      'chuck', 'rest', 'rest', 'rest',
      'accent', 'rest', 'chord', 'chord',
      'chuck', 'rest', 'chord', 'rest',
    ],
  },
  {
    id: 'disco-chuck',
    label: 'Disco Skank',
    bpm: 112,
    swing: 0,
    pads: [
      'accent', 'chuck', 'chuck', 'chord',
      'chuck', 'chuck', 'accent', 'chuck',
      'chuck', 'chord', 'chuck', 'chuck',
      'accent', 'chuck', 'chord', 'chord',
    ],
  },
  {
    id: 'on-the-one',
    label: 'On The One',
    bpm: 98,
    swing: 0,
    pads: [
      'accent', 'rest', 'rest', 'rest',
      'chuck', 'rest', 'rest', 'rest',
      'rest', 'rest', 'chord', 'chord',
      'chuck', 'rest', 'rest', 'rest',
    ],
  },
  {
    id: 'tresillo',
    label: '3+3+2 Push',
    bpm: 94,
    swing: 0,
    pads: [
      'accent', 'chuck', 'chuck', 'accent',
      'chuck', 'chuck', 'accent', 'chuck',
      'accent', 'chuck', 'chuck', 'accent',
      'chuck', 'chuck', 'accent', 'chuck',
    ],
  },
  {
    id: 'nola-swing',
    label: 'New Orleans',
    bpm: 90,
    swing: 0.2,
    pads: [
      'accent', 'rest', 'rest', 'chord',
      'chuck', 'rest', 'accent', 'rest',
      'rest', 'rest', 'chord', 'rest',
      'chuck', 'rest', 'chord', 'rest',
    ],
  },
  {
    id: 'offbeat-sync',
    label: 'Off-Beat "e/a"',
    bpm: 88,
    swing: 0,
    pads: [
      'chuck', 'accent', 'rest', 'rest',
      'chuck', 'rest', 'rest', 'accent',
      'chuck', 'accent', 'rest', 'chord',
      'chuck', 'rest', 'rest', 'accent',
    ],
  },
];

function padsToPattern16(pads: PadState[]): string {
  return pads
    .map((state, idx) => {
      switch (state) {
        case 'accent':
          return idx % 2 === 0 ? 'C>.' : 'T>.';
        case 'chord':
          return idx % 2 === 0 ? 'C.' : 'T.';
        case 'chuck':
          return idx % 4 === 0 ? 'X' : 'x';
        case 'rest':
        default:
          return '.';
      }
    })
    .join(' ');
}

export function MetronomeLabView({ engine }: MetronomeLabViewProps) {
  const [chord, setChord] = useState<(typeof LAB_CHORDS)[number]>('E9');
  const [pads, setPads] = useState<PadState[]>(GROOVE_PRESETS[0].pads);
  const [bpm, setBpm] = useState(92);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sound, setSound] = useState<MetronomeSound>('funk-kit');
  const [subdivision, setSubdivision] = useState<SubdivisionMode>('eighth');
  const [swingAmount, setSwingAmount] = useState(0);
  const [countInEnabled, setCountInEnabled] = useState(false);
  const [autoRamp, setAutoRamp] = useState<AutoRampConfig>({
    enabled: false,
    bpmStep: 2,
    everyBars: 4,
  });
  const [enableGuitarRef, setEnableGuitarRef] = useState(true);
  const [metronomeVolume, setMetronomeVolume] = useState(0.75);
  const [guitarVolume, setGuitarVolume] = useState(0.76);
  const [activeSlotIndex, setActiveSlotIndex] = useState(-1);
  const lastSlotRef = useRef(-1);

  const measure = useMemo(() => buildMeasure(chord, padsToPattern16(pads)), [chord, pads]);

  useEffect(() => {
    engine.setMeasures([measure]);
    engine.setLoopBarIndex(null);
  }, [engine, measure]);

  useEffect(() => {
    engine.setSound(sound);
    engine.setSubdivision(subdivision);
    engine.setSwing(swingAmount);
    engine.setCountInEnabled(countInEnabled);
    engine.setAutoRamp(autoRamp);
    engine.setEnableGuitarRef(enableGuitarRef);
    engine.setMetronomeVolume(metronomeVolume);
    engine.setGuitarVolume(guitarVolume);
    engine.setBpm(bpm);
    engine.setCallbacks({
      onBpmAutoRamp: (newBpm) => setBpm(newBpm),
    });
  }, [
    engine,
    sound,
    subdivision,
    swingAmount,
    countInEnabled,
    autoRamp,
    enableGuitarRef,
    metronomeVolume,
    guitarVolume,
    bpm,
  ]);

  useEffect(() => {
    return () => {
      engine.stop();
    };
  }, [engine]);

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
      setActiveSlotIndex(-1);
      lastSlotRef.current = -1;
    } else {
      await engine.start({ bpm });
      setIsPlaying(true);
    }
  }, [engine, isPlaying, bpm]);

  const handleCyclePad = (idx: number) => {
    setPads((prev) => {
      const next = [...prev];
      const curIdx = PAD_ORDER.indexOf(next[idx]);
      next[idx] = PAD_ORDER[(curIdx + 1) % PAD_ORDER.length];
      return next;
    });
  };

  const handleLoadPreset = (preset: (typeof GROOVE_PRESETS)[number]) => {
    setPads([...preset.pads]);
    setBpm(preset.bpm);
    setSwingAmount(preset.swing);
    engine.setBpm(preset.bpm);
    engine.setSwing(preset.swing);
  };

  const handleVisualFrame = useCallback((snap: AudioVisualSnapshot) => {
    const nextSlot = snap.isRunning && !snap.isCountIn ? snap.currentSlotIndex : -1;
    if (nextSlot !== lastSlotRef.current) {
      lastSlotRef.current = nextSlot;
      setActiveSlotIndex(nextSlot);
    }
  }, []);

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[370px_1fr]">
      <PendulumMetronome
        engine={engine}
        bpm={bpm}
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
        onBpmChange={(next) => {
          const clamped = clampBpm(next);
          setBpm(clamped);
          engine.setBpm(clamped);
        }}
        onSoundChange={setSound}
        onSubdivisionChange={setSubdivision}
        onSwingChange={setSwingAmount}
        onToggleCountIn={() => setCountInEnabled((v) => !v)}
        onAutoRampChange={setAutoRamp}
        onToggleGuitarRef={() => setEnableGuitarRef((v) => !v)}
        onMetronomeVolumeChange={setMetronomeVolume}
        onGuitarVolumeChange={setGuitarVolume}
        onRestart={() => void engine.restartExercise(false).then(() => setIsPlaying(true))}
        onVisualFrame={handleVisualFrame}
      />

      <div className="space-y-5">
        {/* Interactive 16-Step Funk Groove Builder */}
        <section className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-2xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#241e31] pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Wand2 className="h-4 w-4 text-orange-400" />
                Interactive 16th-Note Groove Lab
              </h2>
              <p className="text-xs text-[#9b8db2]">
                Click any slot to cycle <span className="text-amber-300">Accent</span> →{' '}
                <span className="text-cyan-300">Chord</span> →{' '}
                <span className="text-purple-300">Chuck (X)</span> →{' '}
                <span className="text-[#786b8f]">Rest</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-[#2a2338] bg-[#110e17] p-0.5">
                {LAB_CHORDS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setChord(c)}
                    className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition ${
                      chord === c
                        ? 'bg-orange-500/25 text-orange-200'
                        : 'text-[#84779a] hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPads(Array(16).fill('rest'))}
                className="inline-flex items-center gap-1 rounded-xl border border-[#2d263d] bg-[#120f18] px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#9b8db2] hover:border-rose-400/50 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            </div>
          </div>

          {/* 16 Pad Matrix */}
          <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[540px] grid-cols-16 gap-1.5">
              {pads.map((state, idx) => {
                const isActive = isPlaying && activeSlotIndex === idx;
                const isBeatStart = idx % 4 === 0;
                const label = COUNT_LABELS[idx];

                const styleMap: Record<PadState, string> = {
                  accent: 'border-amber-400/80 bg-amber-500/25 text-amber-100',
                  chord: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100',
                  chuck: 'border-purple-400/55 bg-purple-500/20 text-purple-200',
                  rest: 'border-[#251f33] bg-[#120f18] text-[#5e5273]',
                };
                const shortBadge: Record<PadState, string> = {
                  accent: '>',
                  chord: 'C',
                  chuck: 'X',
                  rest: '·',
                };

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCyclePad(idx)}
                    className={`flex flex-col items-center justify-between gap-2 rounded-xl border py-2.5 font-mono transition hover:brightness-110 ${
                      styleMap[state]
                    } ${isActive ? 'ring-2 ring-orange-400 shadow-[0_0_16px_rgba(249,115,22,0.5)]' : ''} ${
                      isBeatStart && idx > 0 ? 'ml-0.5' : ''
                    }`}
                  >
                    <span className={`text-[10px] ${isBeatStart ? 'font-bold' : 'opacity-75'}`}>
                      {label}
                    </span>
                    <span className="text-sm font-bold leading-none">{shortBadge[state]}</span>
                    <span className="text-[9px] opacity-70">{idx % 2 === 0 ? '↓' : '↑'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preset Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#7e7194]">
              Presets:
            </span>
            {GROOVE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadPreset(preset)}
                className="rounded-lg border border-[#2a2338] bg-[#120f18] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#c5bcd6] transition hover:border-orange-500/50 hover:text-orange-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* Live Playable Guitar Pro Tab reflecting the custom groove */}
        <GuitarProTabView
          measures={[measure]}
          activeBarIndex={0}
          activeSlotIndex={activeSlotIndex}
          loopBarIndex={null}
          isPlaying={isPlaying}
          onLoopBarChange={() => {}}
          onTogglePlay={() => void handleTogglePlay()}
        />
      </div>
    </div>
  );
}
