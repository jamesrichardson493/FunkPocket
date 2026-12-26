import { useState } from 'react';
import { Eye, EyeOff, Pause, Play, Repeat } from 'lucide-react';
import type { FunkMeasure, FunkStep, GuitarString } from '../types/funk';
import { STRING_LABELS } from '../data/chords';

interface GuitarProTabViewProps {
  measures: FunkMeasure[];
  activeBarIndex: number;
  activeSlotIndex: number; // -1 when stopped/count-in, else 0..15
  loopBarIndex: number | null;
  isPlaying: boolean;
  onLoopBarChange: (barIndex: number | null) => void;
  onTogglePlay: () => void;
}

const STRING_ORDER: GuitarString[] = [1, 2, 3, 4, 5, 6];
const COUNT_LABELS = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a'];

/**
 * Guitar Pro-style SVG rhythmic notation row for a 16-slot 4/4 measure.
 * Draws authentic stems, primary 8th beams, full & broken/partial 16th beams,
 * staccato dots, accent marks (>), and clean rest glyphs.
 */
function RhythmNotationRow({
  steps,
  isActiveBar,
  activeSlotIndex,
}: {
  steps: FunkStep[];
  isActiveBar: boolean;
  activeSlotIndex: number;
}) {
  // Aligns perfectly with the 16-column grid in the tablature
  const colW = 36;
  const width = 16 * colW;
  const height = 46;
  const stemTop = 10;
  const stemBottom = 34;
  const secondaryBeamY = 17;

  const isStruck = (s: FunkStep) => s.kind === 'chord' || s.kind === 'chuck';
  const cx = (slot: number) => slot * colW + colW / 2;

  const elements: React.ReactNode[] = [];

  for (let beat = 0; beat < 4; beat++) {
    const bStart = beat * 4;
    const beatSteps = steps.slice(bStart, bStart + 4);
    const struckSlots = beatSteps
      .map((s, offset) => ({ s, slot: bStart + offset, offset }))
      .filter((item) => isStruck(item.s));

    // Beat separator guide line
    if (beat > 0) {
      elements.push(
        <line
          key={`sep-${beat}`}
          x1={bStart * colW}
          y1={4}
          x2={bStart * colW}
          y2={height - 4}
          stroke="#241e31"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
      );
    }

    // Stems, rests, accent chevrons, and staccato dots
    for (let offset = 0; offset < 4; offset++) {
      const slot = bStart + offset;
      const step = beatSteps[offset];
      const x = cx(slot);
      const isColActive = isActiveBar && activeSlotIndex === slot;

      if (isColActive) {
        elements.push(
          <rect
            key={`hl-${slot}`}
            x={slot * colW + 2}
            y={2}
            width={colW - 4}
            height={height - 4}
            rx={4}
            fill="rgba(249,115,22,0.16)"
          />
        );
      }

      if (isStruck(step)) {
        const strokeColor = isColActive
          ? '#fbbf24'
          : step.kind === 'chuck'
          ? '#c084fc'
          : '#d6cde4';
        const isDotted8thOrLonger = step.duration16ths >= 3;

        elements.push(
          <g key={`stem-${slot}`}>
            <line
              x1={x}
              y1={stemTop}
              x2={x}
              y2={stemBottom}
              stroke={strokeColor}
              strokeWidth={isColActive ? 2.2 : 1.7}
              strokeLinecap="round"
            />
            {/* Notehead dot or X */}
            {step.kind === 'chuck' ? (
              <path
                d={`M ${x - 3.5} ${stemBottom - 3.5} L ${x + 3.5} ${stemBottom + 3.5} M ${x + 3.5} ${stemBottom - 3.5} L ${x - 3.5} ${stemBottom + 3.5}`}
                stroke={strokeColor}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            ) : (
              <ellipse
                cx={x}
                cy={stemBottom}
                rx="3.6"
                ry="2.6"
                fill={strokeColor}
                transform={`rotate(-18 ${x} ${stemBottom})`}
              />
            )}
            {/* Augmentation dot for dotted 8th */}
            {isDotted8thOrLonger && (
              <circle cx={x + 7.5} cy={stemBottom - 1} r="1.7" fill={strokeColor} />
            )}
            {/* Staccato dot */}
            {step.staccato && (
              <circle cx={x} cy={stemBottom + 6.5} r="1.7" fill="#fbbf24" />
            )}
            {/* Accent chevron > */}
            {step.accent && (
              <path
                d={`M ${x - 4} ${stemTop - 7} L ${x + 3.5} ${stemTop - 4.5} L ${x - 4} ${stemTop - 2}`}
                fill="none"
                stroke="#f97316"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        );
      } else if (step.kind === 'rest') {
        elements.push(
          <text
            key={`rest-${slot}`}
            x={x}
            y={stemBottom - 4}
            textAnchor="middle"
            dominantBaseline="central"
            fill={isColActive ? '#fbbf24' : '#574c6b'}
            fontSize="14"
            fontFamily="serif"
          >
            𝄿
          </text>
        );
      }
    }

    // Primary 8th-note horizontal beam connecting all struck notes in the beat
    if (struckSlots.length >= 2) {
      const firstX = cx(struckSlots[0].slot);
      const lastX = cx(struckSlots[struckSlots.length - 1].slot);
      elements.push(
        <line
          key={`beam1-${beat}`}
          x1={firstX}
          y1={stemTop}
          x2={lastX}
          y2={stemTop}
          stroke="#b9aec9"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
      );

      // Authentic 16th-note secondary beams (full segments between adjacent 16th strikes,
      // plus short flag ticks for isolated 16th notes like dotted-8th + 16th)
      const struckOffsetSet = new Set(struckSlots.map((item) => item.offset));
      for (let i = 0; i < struckSlots.length; i++) {
        const cur = struckSlots[i];
        const next = struckSlots[i + 1];
        const curX = cx(cur.slot);

        // If this event is a 1-sixteenth event adjacent to the next event (offset diff === 1)
        if (next && next.offset === cur.offset + 1 && cur.s.duration16ths === 1) {
          elements.push(
            <line
              key={`beam2-${cur.slot}`}
              x1={curX}
              y1={secondaryBeamY}
              x2={cx(next.slot)}
              y2={secondaryBeamY}
              stroke="#22d3ee"
              strokeWidth="2.6"
              strokeLinecap="square"
            />
          );
        } else if (cur.s.duration16ths === 1) {
          const prevAdjacent = struckOffsetSet.has(cur.offset - 1) && beatSteps[cur.offset - 1].duration16ths === 1;
          if (!prevAdjacent) {
            // Partial broken 16th beam (stub toward inside of beat)
            const dir = cur.offset === 0 ? 1 : cur.offset === 3 ? -1 : cur.offset === 1 ? 1 : -1;
            elements.push(
              <line
                key={`beam2stub-${cur.slot}`}
                x1={curX}
                y1={secondaryBeamY}
                x2={curX + dir * 10}
                y2={secondaryBeamY}
                stroke="#22d3ee"
                strokeWidth="2.6"
                strokeLinecap="square"
              />
            );
          }
        }
      }
    } else if (struckSlots.length === 1) {
      // Single struck note inside beat: quarter flag or 16th flag
      const item = struckSlots[0];
      const x = cx(item.slot);
      if (item.s.duration16ths <= 1) {
        elements.push(
          <g key={`flags-${item.slot}`}>
            <path d={`M ${x} ${stemTop} Q ${x + 10} ${stemTop + 4} ${x + 6} ${stemTop + 12}`} fill="none" stroke="#b9aec9" strokeWidth="2" />
            <path d={`M ${x} ${secondaryBeamY} Q ${x + 10} ${secondaryBeamY + 4} ${x + 6} ${secondaryBeamY + 11}`} fill="none" stroke="#22d3ee" strokeWidth="1.8" />
          </g>
        );
      } else if (item.s.duration16ths === 2) {
        elements.push(
          <path key={`flag8-${item.slot}`} d={`M ${x} ${stemTop} Q ${x + 10} ${stemTop + 4} ${x + 6} ${stemTop + 12}`} fill="none" stroke="#b9aec9" strokeWidth="2" />
        );
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-[46px] w-full overflow-visible"
      preserveAspectRatio="none"
    >
      {elements}
    </svg>
  );
}

/**
 * Renders smooth curved tie arcs across sustained 16th slots on the top of the tab measure.
 */
function TieArcsOverlay({ steps }: { steps: FunkStep[] }) {
  const colW = 36;
  const width = 16 * colW;
  const height = 14;
  const arcs: React.ReactNode[] = [];

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if ((s.kind === 'chord' || s.kind === 'chuck') && s.duration16ths > 1) {
      const endSlot = Math.min(15, i + s.duration16ths - 1);
      const x1 = i * colW + colW / 2;
      const x2 = endSlot * colW + colW / 2;
      const mid = (x1 + x2) / 2;
      arcs.push(
        <path
          key={`tie-${i}`}
          d={`M ${x1} 12 Q ${mid} 1 ${x2} 12`}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );
    }
  }

  if (arcs.length === 0) return null;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-[14px] w-full overflow-visible"
      preserveAspectRatio="none"
    >
      {arcs}
    </svg>
  );
}

export function GuitarProTabView({
  measures,
  activeBarIndex,
  activeSlotIndex,
  loopBarIndex,
  isPlaying,
  onLoopBarChange,
  onTogglePlay,
}: GuitarProTabViewProps) {
  const [showAirStrums, setShowAirStrums] = useState(true);

  return (
    <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-2xl">
      {/* Header Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#241e31] pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#e6dff2]">
            Guitar Pro Tab · 16th Grid
          </span>
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#9c8fb2]">
            <span className="inline-flex items-center gap-1">
              <span className="font-mono font-bold text-orange-400">↓</span> Down
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="font-mono font-bold text-cyan-300">↑</span> Up
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="rounded border border-purple-400/50 bg-purple-500/20 px-1 font-mono text-[9px] font-bold text-purple-200">
                X
              </span>
              Chuck
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="font-mono font-bold text-amber-300">&gt;</span> Accent
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-300" />
              Staccato
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="font-mono font-bold text-emerald-300">s/H</span> Slur
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAirStrums((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
              showAirStrums
                ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                : 'border-[#2d263d] bg-[#120f18] text-[#8d80a3] hover:text-white'
            }`}
            title="Show ghosted arrows during rests and ties"
          >
            {showAirStrums ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            Air-Strums
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-mono text-[10px] font-bold transition ${
              isPlaying
                ? 'bg-orange-500 text-[#0e0c12] hover:bg-orange-400'
                : 'border border-orange-500/45 bg-orange-500/15 text-orange-200 hover:bg-orange-500/25'
            }`}
          >
            {isPlaying ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
            {isPlaying ? 'Pause' : 'Hear Tab'}
          </button>
        </div>
      </div>

      {/* Loop bar pills (when multiple measures) */}
      {measures.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#7e7194]">
            <Repeat className="h-3 w-3" />
            Loop:
          </span>
          <button
            type="button"
            onClick={() => onLoopBarChange(null)}
            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
              loopBarIndex === null
                ? 'border-orange-500/50 bg-orange-500/20 text-orange-200'
                : 'border-[#2a2338] bg-[#120f18] text-[#8d80a3] hover:text-white'
            }`}
          >
            All {measures.length} Bars
          </button>
          {measures.map((m, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onLoopBarChange(loopBarIndex === idx ? null : idx)}
              className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                loopBarIndex === idx
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-[#2a2338] bg-[#120f18] text-[#8d80a3] hover:text-white'
              }`}
            >
              Bar {idx + 1} ({m.chord})
            </button>
          ))}
        </div>
      )}

      {/* Measure Stack */}
      <div className="space-y-4 overflow-x-auto pb-1">
        {measures.map((measure, barIdx) => {
          const isActiveBar = isPlaying && activeBarIndex === barIdx;
          const isLooped = loopBarIndex === barIdx;
          const isDimmedByLoop = loopBarIndex !== null && loopBarIndex !== barIdx;

          return (
            <div
              key={barIdx}
              onClick={() => {
                if (measures.length > 1) {
                  onLoopBarChange(isLooped ? null : barIdx);
                }
              }}
              className={`min-w-[610px] rounded-xl border p-3.5 transition ${
                measures.length > 1 ? 'cursor-pointer' : ''
              } ${
                isActiveBar
                  ? 'border-orange-500/55 bg-[#1d1828] shadow-[0_0_24px_rgba(249,115,22,0.1)]'
                  : isLooped
                  ? 'border-cyan-400/50 bg-[#181523]'
                  : 'border-[#241e31] bg-[#120f18] hover:border-[#342c45]'
              } ${isDimmedByLoop ? 'opacity-45' : 'opacity-100'}`}
            >
              {/* Bar Header */}
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-orange-500/18 px-2.5 py-0.5 font-mono text-sm font-bold text-orange-300">
                    {measure.chord}
                  </span>
                  {measure.voicingLabel && (
                    <span className="rounded border border-[#2a2338] bg-[#191522] px-2 py-0.5 font-mono text-[10px] text-[#9b8db2]">
                      {measure.voicingLabel}
                    </span>
                  )}
                  <span className="font-mono text-[10px] font-medium text-[#75688a]">
                    Bar {barIdx + 1}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {isLooped && (
                    <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-200">
                      Looping
                    </span>
                  )}
                  {isActiveBar && (
                    <span className="h-2 w-2 rounded-full bg-orange-400 shadow-[0_0_10px_rgba(249,115,22,0.95)]" />
                  )}
                </div>
              </div>

              {/* 16th Count Ruler + Accent / Technique Row */}
              <div className="grid grid-cols-[26px_repeat(16,minmax(0,1fr))] items-center">
                <span className="font-mono text-[9px] text-[#5e5273]">cnt</span>
                {COUNT_LABELS.map((lbl, slotIdx) => {
                  const isColActive = isActiveBar && activeSlotIndex === slotIdx;
                  const isBeatStart = slotIdx % 4 === 0;
                  const step = measure.steps[slotIdx];
                  const techPrefix =
                    step.technique === 'slide-up'
                      ? 's/'
                      : step.technique === 'slide-down'
                      ? 's\\'
                      : step.technique === 'hammer'
                      ? 'H'
                      : step.technique === 'pull'
                      ? 'P'
                      : '';

                  return (
                    <div
                      key={slotIdx}
                      className={`flex flex-col items-center justify-end pb-1 ${
                        isBeatStart && slotIdx > 0 ? 'border-l border-[#2a2338]' : ''
                      }`}
                    >
                      <span
                        className={`h-3 font-mono text-[9px] font-bold leading-none ${
                          techPrefix ? 'text-emerald-300' : 'text-transparent'
                        }`}
                      >
                        {techPrefix || '.'}
                      </span>
                      <span
                        className={`font-mono text-[11px] leading-tight transition-colors ${
                          isColActive
                            ? 'font-bold text-orange-300'
                            : isBeatStart
                            ? 'font-bold text-[#e6dff2]'
                            : lbl === '&'
                            ? 'font-semibold text-[#9a8db0]'
                            : 'text-[#675a7d]'
                        }`}
                      >
                        {lbl}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Tie Arcs above 6-string tab */}
              <div className="grid grid-cols-[26px_1fr]">
                <span />
                <TieArcsOverlay steps={measure.steps} />
              </div>

              {/* 6-String Tablature Staff */}
              <div className="relative">
                {STRING_ORDER.map((stringNum) => (
                  <div
                    key={stringNum}
                    className="relative grid h-[22px] grid-cols-[26px_repeat(16,minmax(0,1fr))] items-center"
                  >
                    {/* String label */}
                    <span className="font-mono text-[10px] font-semibold text-[#8b7fa1]">
                      {STRING_LABELS[stringNum]}
                    </span>

                    {/* Horizontal continuous string line */}
                    <div
                      className="pointer-events-none absolute right-0 left-[24px] top-1/2 -translate-y-1/2"
                      style={{
                        height: stringNum >= 4 ? '1.5px' : '1px',
                        backgroundColor:
                          stringNum >= 5 ? '#4c4161' : stringNum >= 3 ? '#3b324c' : '#2f273d',
                      }}
                    />

                    {measure.steps.map((step, slotIdx) => {
                      const note = step.notes.find((n) => n.string === stringNum);
                      const isColActive = isActiveBar && activeSlotIndex === slotIdx;
                      const isBeatStart = slotIdx % 4 === 0;
                      const isChuckNote = note?.fret === 'x';
                      const isSlur = Boolean(step.technique);

                      return (
                        <div
                          key={slotIdx}
                          className={`relative z-10 flex h-full items-center justify-center transition-colors ${
                            isBeatStart && slotIdx > 0 ? 'border-l border-[#241e31]' : ''
                          } ${isColActive ? 'bg-orange-500/18' : ''}`}
                        >
                          {note !== undefined && (
                            <span
                              className={`inline-flex h-[18px] min-w-[19px] items-center justify-center rounded px-0.5 font-mono text-[11px] font-bold leading-none transition-transform ${
                                isColActive
                                  ? 'scale-110 bg-orange-400 text-[#0e0c12] shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                                  : isChuckNote
                                  ? step.accent
                                    ? 'border border-purple-400/80 bg-purple-500/25 text-purple-200'
                                    : 'bg-[#191522]/90 text-purple-400/80'
                                  : step.accent
                                  ? 'border border-amber-400/85 bg-[#2d2116] text-amber-200'
                                  : isSlur
                                  ? 'border border-emerald-400/55 bg-[#122621] text-emerald-200'
                                  : 'border border-[#3f3554] bg-[#1b1625] text-[#f3eef9]'
                              }`}
                            >
                              {note.fret}
                            </span>
                          )}
                          {note === undefined && step.kind === 'tie' && stringNum === 3 && (
                            <span className="font-mono text-[11px] text-amber-300/60">~</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Authentic Guitar Pro SVG Rhythmic Notation Row */}
              <div className="mt-1 grid grid-cols-[26px_1fr] items-center border-t border-[#221c2e] pt-1">
                <span className="font-mono text-[9px] text-[#5e5273]">rhy</span>
                <RhythmNotationRow
                  steps={measure.steps}
                  isActiveBar={isActiveBar}
                  activeSlotIndex={activeSlotIndex}
                />
              </div>

              {/* Constant 16th-Note Strum Arrows Row */}
              <div className="mt-0.5 grid grid-cols-[26px_repeat(16,minmax(0,1fr))] items-center border-t border-[#201a2b] pt-1">
                <span className="font-mono text-[9px] text-[#5e5273]">str</span>
                {measure.steps.map((step, slotIdx) => {
                  const isColActive = isActiveBar && activeSlotIndex === slotIdx;
                  const isBeatStart = slotIdx % 4 === 0;
                  const isSilent = step.kind === 'rest' || step.kind === 'tie';
                  const arrow = step.strum === 'D' ? '↓' : '↑';

                  return (
                    <div
                      key={slotIdx}
                      className={`flex h-5 items-center justify-center rounded-sm font-mono text-xs font-bold transition ${
                        isBeatStart && slotIdx > 0 ? 'border-l border-[#221c2e]' : ''
                      } ${isColActive ? 'bg-orange-500/20' : ''} ${
                        isSilent
                          ? showAirStrums
                            ? 'text-[#3e3552]'
                            : 'text-transparent'
                          : step.kind === 'chuck'
                          ? step.accent
                            ? 'text-purple-300'
                            : 'text-purple-400/55'
                          : step.strum === 'D'
                          ? 'text-orange-400'
                          : 'text-cyan-300'
                      }`}
                    >
                      {arrow}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
