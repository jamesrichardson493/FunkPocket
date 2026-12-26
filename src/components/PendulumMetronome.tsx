import { useEffect, useMemo, useRef } from 'react';
import {
  Guitar,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AutoRampConfig, MetronomeSound, SubdivisionMode } from '../types/funk';
import {
  clampBpm,
  computeBeatFlash,
  computePendulumAngle,
  computeWeightPosition,
  PENDULUM_MAX_ANGLE_DEG,
  PENDULUM_TOTAL_SWEEP_DEG,
  SIXTEENTH_ARC_ANGLES,
} from '../audio/metronomeMath';
import type { AudioVisualSnapshot, FunkAudioEngine } from '../audio/FunkAudioEngine';

interface PendulumMetronomeProps {
  engine: FunkAudioEngine;
  bpm: number;
  targetBpm?: number;
  isPlaying: boolean;
  sound: MetronomeSound;
  subdivision: SubdivisionMode;
  swingAmount: number;
  countInEnabled: boolean;
  autoRamp: AutoRampConfig;
  enableGuitarRef?: boolean;
  showGuitarControls?: boolean;
  metronomeVolume: number;
  guitarVolume?: number;
  onTogglePlay: () => void;
  onBpmChange: (nextBpm: number) => void;
  onSoundChange: (sound: MetronomeSound) => void;
  onSubdivisionChange: (mode: SubdivisionMode) => void;
  onSwingChange: (amount: number) => void;
  onToggleCountIn: () => void;
  onAutoRampChange: (config: AutoRampConfig) => void;
  onToggleGuitarRef?: () => void;
  onMetronomeVolumeChange: (vol: number) => void;
  onGuitarVolumeChange?: (vol: number) => void;
  onRestart?: () => void;
  onVisualFrame?: (snapshot: AudioVisualSnapshot) => void;
}

const SOUND_OPTIONS: { id: MetronomeSound; label: string }[] = [
  { id: 'funk-kit', label: 'Funk Kit' },
  { id: 'backbeat-2-4', label: '2&4' },
  { id: 'woodblock', label: 'Wood' },
  { id: 'rimclick', label: 'Rim' },
  { id: 'muted', label: 'Mute' },
];

const SUBDIVISION_OPTIONS: { id: SubdivisionMode; label: string }[] = [
  { id: 'quarter', label: '1/4' },
  { id: 'eighth', label: '1/8' },
  { id: 'sixteenth', label: '1/16' },
];

const AUTO_RAMP_PRESETS: { id: string; label: string; config: AutoRampConfig }[] = [
  { id: 'off', label: 'Off', config: { enabled: false, bpmStep: 2, everyBars: 4 } },
  { id: '2-4', label: '+2 / 4b', config: { enabled: true, bpmStep: 2, everyBars: 4 } },
  { id: '4-4', label: '+4 / 4b', config: { enabled: true, bpmStep: 4, everyBars: 4 } },
  { id: '2-8', label: '+2 / 8b', config: { enabled: true, bpmStep: 2, everyBars: 8 } },
];

// SVG geometry centered at pivot (200, 224)
const PIVOT_X = 200;
const PIVOT_Y = 224;
const ARC_RADIUS = 172;
const ROD_LENGTH = 180;
const SUB_LABELS = ['1', 'e', '&', 'a'] as const;

function polarToSvg(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: PIVOT_X + radius * Math.sin(rad),
    y: PIVOT_Y - radius * Math.cos(rad),
  };
}

function buildArcPath(startDeg: number, endDeg: number, radius: number): string {
  const s = polarToSvg(startDeg, radius);
  const e = polarToSvg(endDeg, radius);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

export function PendulumMetronome({
  engine,
  bpm,
  targetBpm,
  isPlaying,
  sound,
  subdivision,
  swingAmount,
  countInEnabled,
  autoRamp,
  enableGuitarRef = true,
  showGuitarControls = true,
  metronomeVolume,
  guitarVolume = 0.72,
  onTogglePlay,
  onBpmChange,
  onSoundChange,
  onSubdivisionChange,
  onSwingChange,
  onToggleCountIn,
  onAutoRampChange,
  onToggleGuitarRef,
  onMetronomeVolumeChange,
  onGuitarVolumeChange,
  onRestart,
  onVisualFrame,
}: PendulumMetronomeProps) {
  const armRef = useRef<SVGGElement | null>(null);
  const leftGlowRef = useRef<SVGCircleElement | null>(null);
  const rightGlowRef = useRef<SVGCircleElement | null>(null);
  const centerGlowRef = useRef<SVGCircleElement | null>(null);
  const beatDotRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const subPillRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const countInBadgeRef = useRef<HTMLDivElement | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const onVisualFrameRef = useRef(onVisualFrame);
  onVisualFrameRef.current = onVisualFrame;

  const ticks = useMemo(() => {
    const items: { angle: number; major: boolean; label?: string }[] = [];
    for (let deg = -PENDULUM_MAX_ANGLE_DEG; deg <= PENDULUM_MAX_ANGLE_DEG; deg += 5) {
      const major = deg % 15 === 0;
      const showLabel = deg === -75 || deg === -45 || deg === 0 || deg === 45 || deg === 75;
      items.push({
        angle: deg,
        major,
        label: showLabel ? (deg === 0 ? '0°' : `${deg > 0 ? '+' : ''}${deg}°`) : undefined,
      });
    }
    return items;
  }, []);

  const sweepArcPath = useMemo(
    () => buildArcPath(-PENDULUM_MAX_ANGLE_DEG, PENDULUM_MAX_ANGLE_DEG, ARC_RADIUS),
    []
  );
  const innerArcPath = useMemo(
    () => buildArcPath(-PENDULUM_MAX_ANGLE_DEG, PENDULUM_MAX_ANGLE_DEG, ARC_RADIUS - 16),
    []
  );
  const leftApex = useMemo(() => polarToSvg(-PENDULUM_MAX_ANGLE_DEG, ARC_RADIUS), []);
  const rightApex = useMemo(() => polarToSvg(PENDULUM_MAX_ANGLE_DEG, ARC_RADIUS), []);
  const centerApex = useMemo(() => polarToSvg(0, ARC_RADIUS), []);
  const eMarker = useMemo(() => polarToSvg(SIXTEENTH_ARC_ANGLES[1], ARC_RADIUS - 28), []);
  const aMarker = useMemo(() => polarToSvg(SIXTEENTH_ARC_ANGLES[3], ARC_RADIUS - 28), []);

  const weightNorm = computeWeightPosition(bpm);
  const bobY = PIVOT_Y - ROD_LENGTH * (1 - weightNorm);

  // Zero-rerender 60fps animation loop updating SVG transforms & LEDs directly
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const snap = engine.getVisualSnapshot();
      const angle = snap.isRunning ? snap.angleDeg : computePendulumAngle(0);

      if (armRef.current) {
        armRef.current.setAttribute('transform', `rotate(${angle.toFixed(2)} ${PIVOT_X} ${PIVOT_Y})`);
      }

      if (snap.isRunning) {
        const flash = computeBeatFlash(snap.continuousBeat, 4);

        if (leftGlowRef.current) {
          leftGlowRef.current.setAttribute('opacity', (0.14 + flash.leftIntensity * 0.86).toFixed(2));
          leftGlowRef.current.setAttribute(
            'fill',
            flash.isBeatOne && flash.leftIntensity > 0.1 ? '#34d399' : '#f97316'
          );
        }
        if (rightGlowRef.current) {
          rightGlowRef.current.setAttribute('opacity', (0.14 + flash.rightIntensity * 0.86).toFixed(2));
          rightGlowRef.current.setAttribute('fill', '#f97316');
        }
        if (centerGlowRef.current) {
          centerGlowRef.current.setAttribute('opacity', (0.18 + flash.centerIntensity * 0.78).toFixed(2));
        }

        // 4-beat LED dots
        for (let i = 0; i < 4; i++) {
          const el = beatDotRefs.current[i];
          if (!el) continue;
          const active = snap.isCountIn ? snap.countInBeat - 1 === i : snap.currentBeatInBar === i;
          if (active) {
            el.style.transform = 'scale(1.18)';
            el.style.backgroundColor = snap.isCountIn
              ? '#22d3ee'
              : i === 0
              ? '#34d399'
              : '#f97316';
            el.style.color = '#0e0c12';
            el.style.boxShadow = snap.isCountIn
              ? '0 0 12px rgba(34,211,238,0.8)'
              : i === 0
              ? '0 0 12px rgba(52,211,153,0.85)'
              : '0 0 12px rgba(249,115,22,0.8)';
          } else {
            el.style.transform = 'scale(1)';
            el.style.backgroundColor = '#211c2c';
            el.style.color = '#817496';
            el.style.boxShadow = 'none';
          }
        }

        // 1 e & a subdivision pills
        for (let s = 0; s < 4; s++) {
          const el = subPillRefs.current[s];
          if (!el) continue;
          const active = !snap.isCountIn && snap.currentSixteenthInBeat === s;
          if (active) {
            el.style.backgroundColor = s % 2 === 0 ? 'rgba(249,115,22,0.28)' : 'rgba(34,211,238,0.28)';
            el.style.borderColor = s % 2 === 0 ? 'rgba(249,115,22,0.85)' : 'rgba(34,211,238,0.85)';
            el.style.color = s % 2 === 0 ? '#fed7aa' : '#cffafe';
          } else {
            el.style.backgroundColor = '#171320';
            el.style.borderColor = '#2a2238';
            el.style.color = '#6f6282';
          }
        }

        if (countInBadgeRef.current) {
          if (snap.isCountIn) {
            countInBadgeRef.current.textContent = `COUNT-IN  ${snap.countInBeat}`;
            countInBadgeRef.current.style.opacity = '1';
          } else {
            countInBadgeRef.current.style.opacity = '0';
          }
        }
      } else {
        if (leftGlowRef.current) leftGlowRef.current.setAttribute('opacity', '0.18');
        if (rightGlowRef.current) rightGlowRef.current.setAttribute('opacity', '0.18');
        if (centerGlowRef.current) centerGlowRef.current.setAttribute('opacity', '0.2');
        for (let i = 0; i < 4; i++) {
          const el = beatDotRefs.current[i];
          if (!el) continue;
          el.style.transform = 'scale(1)';
          el.style.backgroundColor = '#211c2c';
          el.style.color = '#817496';
          el.style.boxShadow = 'none';
        }
        for (let s = 0; s < 4; s++) {
          const el = subPillRefs.current[s];
          if (!el) continue;
          el.style.backgroundColor = '#171320';
          el.style.borderColor = '#2a2238';
          el.style.color = '#6f6282';
        }
        if (countInBadgeRef.current) {
          countInBadgeRef.current.style.opacity = '0';
        }
      }

      onVisualFrameRef.current?.(snap);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [engine]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2400);
    recent.push(now);
    tapTimesRef.current = recent;

    if (recent.length >= 2) {
      const diffs: number[] = [];
      for (let i = 1; i < recent.length; i++) {
        diffs.push(recent[i] - recent[i - 1]);
      }
      const avgMs = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      if (avgMs > 200) {
        onBpmChange(clampBpm(60000 / avgMs));
      }
    }
  };

  return (
    <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-2xl">
      {/* Header badge */}
      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.85)]" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a79bb9]">
            {PENDULUM_TOTAL_SWEEP_DEG}° Sweep Metronome
          </span>
        </div>
        <div
          ref={countInBadgeRef}
          className="rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-cyan-200 transition-opacity"
          style={{ opacity: 0 }}
        >
          COUNT-IN 1
        </div>
      </div>

      {/* Exact 150-degree Mechanical Pendulum SVG */}
      <div className="relative mx-auto w-full max-w-[360px]">
        <svg viewBox="0 0 400 250" className="h-auto w-full select-none overflow-visible">
          <defs>
            <linearGradient id="fp-rod-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8a7a99" />
              <stop offset="45%" stopColor="#f3eef9" />
              <stop offset="100%" stopColor="#6c5d7b" />
            </linearGradient>
            <linearGradient id="fp-bob-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="48%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
            <radialGradient id="fp-face-glow" cx="50%" cy="85%" r="75%">
              <stop offset="0%" stopColor="rgba(249,115,22,0.16)" />
              <stop offset="65%" stopColor="rgba(34,211,238,0.04)" />
              <stop offset="100%" stopColor="rgba(14,12,18,0)" />
            </radialGradient>
            <filter id="fp-soft-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle ambient arc wedge */}
          <path
            d={`M ${PIVOT_X} ${PIVOT_Y} L ${leftApex.x.toFixed(2)} ${leftApex.y.toFixed(2)} A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${rightApex.x.toFixed(2)} ${rightApex.y.toFixed(2)} Z`}
            fill="url(#fp-face-glow)"
          />

          {/* Boundary dashed rays for exact -75° / +75° */}
          <line
            x1={PIVOT_X}
            y1={PIVOT_Y}
            x2={leftApex.x}
            y2={leftApex.y}
            stroke="#342c45"
            strokeDasharray="3 5"
            strokeWidth="1"
          />
          <line
            x1={PIVOT_X}
            y1={PIVOT_Y}
            x2={rightApex.x}
            y2={rightApex.y}
            stroke="#342c45"
            strokeDasharray="3 5"
            strokeWidth="1"
          />

          {/* Main 150-degree track arcs */}
          <path
            d={sweepArcPath}
            fill="none"
            stroke="#312942"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d={innerArcPath}
            fill="none"
            stroke="#221c2e"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Graduated degree tick marks */}
          {ticks.map(({ angle, major, label }) => {
            const pOuter = polarToSvg(angle, ARC_RADIUS - 2);
            const pInner = polarToSvg(angle, ARC_RADIUS - (major ? 14 : 8));
            const pLabel = polarToSvg(angle, ARC_RADIUS + 18);
            return (
              <g key={angle}>
                <line
                  x1={pOuter.x}
                  y1={pOuter.y}
                  x2={pInner.x}
                  y2={pInner.y}
                  stroke={major ? '#9e8fb4' : '#3d3350'}
                  strokeWidth={major ? 1.8 : 1}
                  strokeLinecap="round"
                />
                {label && (
                  <text
                    x={pLabel.x}
                    y={pLabel.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={angle === 0 ? '#22d3ee' : '#9687ab'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={angle === 0 || Math.abs(angle) === 75 ? '700' : '500'}
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          })}

          {/* 16th-note crossing markers ("e", "&", "a") along cosine arc */}
          <g opacity="0.72">
            <circle cx={eMarker.x} cy={eMarker.y} r="2.2" fill="#22d3ee" />
            <text
              x={eMarker.x}
              y={eMarker.y + 12}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
            >
              e
            </text>
            <text
              x={centerApex.x}
              y={centerApex.y + 34}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              &amp;
            </text>
            <circle cx={aMarker.x} cy={aMarker.y} r="2.2" fill="#22d3ee" />
            <text
              x={aMarker.x}
              y={aMarker.y + 12}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
            >
              a
            </text>
          </g>

          {/* Left (-75°), Center (0°), Right (+75°) lanterns */}
          <circle
            ref={leftGlowRef}
            cx={leftApex.x}
            cy={leftApex.y}
            r="10"
            fill="#f97316"
            opacity="0.18"
            filter="url(#fp-soft-glow)"
          />
          <circle cx={leftApex.x} cy={leftApex.y} r="4.2" fill="#16131d" stroke="#f97316" strokeWidth="1.5" />

          <circle
            ref={centerGlowRef}
            cx={centerApex.x}
            cy={centerApex.y}
            r="7.5"
            fill="#22d3ee"
            opacity="0.2"
            filter="url(#fp-soft-glow)"
          />
          <circle cx={centerApex.x} cy={centerApex.y} r="3" fill="#16131d" stroke="#22d3ee" strokeWidth="1.4" />

          <circle
            ref={rightGlowRef}
            cx={rightApex.x}
            cy={rightApex.y}
            r="10"
            fill="#f97316"
            opacity="0.18"
            filter="url(#fp-soft-glow)"
          />
          <circle cx={rightApex.x} cy={rightApex.y} r="4.2" fill="#16131d" stroke="#f97316" strokeWidth="1.5" />

          {/* Sweeping Pendulum Arm */}
          <g ref={armRef} transform={`rotate(${computePendulumAngle(0).toFixed(2)} ${PIVOT_X} ${PIVOT_Y})`}>
            {/* Rod */}
            <rect
              x={PIVOT_X - 2.6}
              y={PIVOT_Y - ROD_LENGTH}
              width="5.2"
              height={ROD_LENGTH + 10}
              rx="2.6"
              fill="url(#fp-rod-grad)"
            />
            {/* Glowing tip needle */}
            <circle
              cx={PIVOT_X}
              cy={PIVOT_Y - ROD_LENGTH}
              r="4.5"
              fill="#fbbf24"
              filter="url(#fp-soft-glow)"
            />
            {/* Sliding brass counterweight bob */}
            <g transform={`translate(${PIVOT_X}, ${bobY})`}>
              <polygon
                points="-14,-11 14,-11 10,12 -10,12"
                fill="url(#fp-bob-grad)"
                stroke="#fde68a"
                strokeOpacity="0.6"
                strokeWidth="1.2"
              />
              <line x1="-10" y1="0" x2="10" y2="0" stroke="#7c2d12" strokeWidth="1.2" opacity="0.65" />
            </g>
          </g>

          {/* Pivot cap */}
          <circle cx={PIVOT_X} cy={PIVOT_Y} r="13" fill="#211c2c" stroke="#473c5e" strokeWidth="2" />
          <circle cx={PIVOT_X} cy={PIVOT_Y} r="5" fill="#f97316" />
        </svg>
      </div>

      {/* Beat 1-2-3-4 dots + Live 1 e & a indicators */}
      <div className="mt-1 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((num, idx) => (
            <div
              key={num}
              ref={(el) => {
                beatDotRefs.current[idx] = el;
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#211c2c] font-mono text-xs font-bold text-[#817496] transition-transform"
            >
              {num}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {SUB_LABELS.map((lbl, sIdx) => (
            <div
              key={lbl}
              ref={(el) => {
                subPillRefs.current[sIdx] = el;
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-[#2a2238] bg-[#171320] font-mono text-[10px] font-bold text-[#6f6282] transition-colors"
            >
              {lbl}
            </div>
          ))}
        </div>
      </div>

      {/* BPM Readout + Quick Tempo Controls */}
      <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#262033] bg-[#110e17] px-3 py-2.5">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
            {bpm}
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase text-[#8b7fa1]">BPM</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onBpmChange(clampBpm(bpm - 5))}
            className="rounded-lg border border-[#2a2338] bg-[#191522] px-2 py-1 font-mono text-xs font-semibold text-[#c6bdd6] transition hover:border-orange-500/50 hover:text-white"
            title="Decrease BPM by 5"
          >
            -5
          </button>
          <button
            type="button"
            onClick={() => onBpmChange(clampBpm(bpm - 1))}
            className="rounded-lg border border-[#2a2338] bg-[#191522] p-1.5 text-[#c6bdd6] transition hover:border-orange-500/50 hover:text-white"
            title="Decrease BPM by 1"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onBpmChange(clampBpm(bpm + 1))}
            className="rounded-lg border border-[#2a2338] bg-[#191522] p-1.5 text-[#c6bdd6] transition hover:border-orange-500/50 hover:text-white"
            title="Increase BPM by 1"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onBpmChange(clampBpm(bpm + 5))}
            className="rounded-lg border border-[#2a2338] bg-[#191522] px-2 py-1 font-mono text-xs font-semibold text-[#c6bdd6] transition hover:border-orange-500/50 hover:text-white"
            title="Increase BPM by 5"
          >
            +5
          </button>
        </div>
      </div>

      {/* Slider + Speed % buttons */}
      <div className="mt-3 space-y-2">
        <input
          type="range"
          min={40}
          max={220}
          value={bpm}
          onChange={(e) => onBpmChange(clampBpm(Number(e.target.value)))}
          className="console-slider w-full"
          aria-label="Tempo BPM"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {targetBpm
              ? [0.7, 0.85, 1].map((mult) => {
                  const presetBpm = clampBpm(targetBpm * mult);
                  const active = Math.abs(bpm - presetBpm) <= 1;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => onBpmChange(presetBpm)}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                        active
                          ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                          : 'border-[#282136] bg-[#14111b] text-[#8d80a3] hover:text-white'
                      }`}
                    >
                      {Math.round(mult * 100)}%
                    </button>
                  );
                })
              : [75, 90, 105, 120].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onBpmChange(val)}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                      bpm === val
                        ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                        : 'border-[#282136] bg-[#14111b] text-[#8d80a3] hover:text-white'
                    }`}
                  >
                    {val}
                  </button>
                ))}
          </div>

          <button
            type="button"
            onClick={handleTapTempo}
            className="rounded-md border border-[#312942] bg-[#1d1828] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#d4cae6] transition hover:border-cyan-400/60 hover:text-cyan-200"
          >
            Tap
          </button>
        </div>
      </div>

      {/* Transport buttons */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
            isPlaying
              ? 'bg-orange-500 text-[#0e0c12] shadow-[0_0_24px_rgba(249,115,22,0.45)] hover:bg-orange-400'
              : 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0e0c12] shadow-[0_0_20px_rgba(249,115,22,0.3)] hover:brightness-110'
          }`}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          {isPlaying ? 'Stop' : 'Play Groove'}
        </button>

        {onRestart && (
          <button
            type="button"
            onClick={onRestart}
            title="Restart from Bar 1 (R)"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2d263d] bg-[#1a1624] text-[#b7aacb] transition hover:border-orange-500/50 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Sound / Kit Selector */}
      <div className="mt-4 space-y-2.5 border-t border-[#231d30] pt-3.5">
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7e7194]">
            Groove / Click Sound
          </span>
          <div className="grid grid-cols-5 gap-1">
            {SOUND_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSoundChange(opt.id)}
                className={`rounded-lg border px-1 py-1.5 font-mono text-[10px] font-semibold transition ${
                  sound === opt.id
                    ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                    : 'border-[#272035] bg-[#120f18] text-[#8d80a3] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subdivision + Swing + Count-in */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#272035] bg-[#110e17] p-0.5">
            {SUBDIVISION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSubdivisionChange(opt.id)}
                className={`rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  subdivision === opt.id
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-[#84779a] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSwingChange(swingAmount > 0 ? 0 : 0.18)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                swingAmount > 0
                  ? 'border-purple-400/60 bg-purple-500/20 text-purple-200'
                  : 'border-[#272035] bg-[#120f18] text-[#8d80a3] hover:text-white'
              }`}
              title="Toggle 16th-note pocket swing"
            >
              {swingAmount > 0 ? `Swing ${Math.round(swingAmount * 100)}%` : 'Straight'}
            </button>

            <button
              type="button"
              onClick={onToggleCountIn}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                countInEnabled
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-[#272035] bg-[#120f18] text-[#8d80a3] hover:text-white'
              }`}
              title="Toggle 4-beat count-in"
            >
              4-Cnt
            </button>
          </div>
        </div>

        {/* Auto-Ramp */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e7194]">
            <TrendingUp className="h-3 w-3 text-amber-400" />
            Ramp
          </span>
          <div className="flex items-center gap-1">
            {AUTO_RAMP_PRESETS.map((preset) => {
              const isSelected =
                autoRamp.enabled === preset.config.enabled &&
                (!autoRamp.enabled ||
                  (autoRamp.bpmStep === preset.config.bpmStep &&
                    autoRamp.everyBars === preset.config.everyBars));
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAutoRampChange(preset.config)}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    isSelected
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-[#272035] bg-[#120f18] text-[#8d80a3] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mix Sliders */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSoundChange(sound === 'muted' ? 'funk-kit' : 'muted')}
              className="w-5 text-[#9a8db0] hover:text-white"
              title="Mute/unmute click & kit (M)"
            >
              {sound === 'muted' ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-orange-400" />
              )}
            </button>
            <span className="w-11 font-mono text-[10px] text-[#8d80a3]">Kit</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(metronomeVolume * 100)}
              onChange={(e) => onMetronomeVolumeChange(Number(e.target.value) / 100)}
              className="console-slider flex-1"
              aria-label="Metronome volume"
            />
            <span className="w-8 text-right font-mono text-[10px] text-[#a79bb9] tabular-nums">
              {Math.round(metronomeVolume * 100)}%
            </span>
          </div>

          {showGuitarControls && onGuitarVolumeChange && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleGuitarRef}
                className="w-5 text-[#9a8db0] hover:text-white"
                title="Toggle Guitar Pro tab playback (G)"
              >
                <Guitar className={`h-3.5 w-3.5 ${enableGuitarRef ? 'text-cyan-400' : 'text-[#5a4e6e]'}`} />
              </button>
              <span className="w-11 font-mono text-[10px] text-[#8d80a3]">Tab</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(guitarVolume * 100)}
                onChange={(e) => onGuitarVolumeChange(Number(e.target.value) / 100)}
                className="console-slider console-slider-cyan flex-1"
                aria-label="Guitar tab volume"
              />
              <span className="w-8 text-right font-mono text-[10px] text-[#a79bb9] tabular-nums">
                {Math.round(guitarVolume * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
