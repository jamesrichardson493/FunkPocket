import type { FunkRoutine, PillarId, PillarMeta, ProgressState } from '../../types/funk';
import { ENGINE_ROUTINES } from './pillar1Engine';
import { CLASSIC_ROUTINES } from './pillar2Classic';
import { SYNCOPATION_ROUTINES } from './pillar3Syncopation';
import { ICONIC_ROUTINES } from './pillar4Iconic';
import { SINGLE_NOTE_ROUTINES } from './pillar5SingleNote';
import { STAMINA_ROUTINES } from './pillar6Stamina';

export const PILLARS: PillarMeta[] = [
  {
    id: 'engine',
    shortLabel: 'Engine',
    title: '16th-Note Engine & Cells',
    description: 'Constant wrist pendulum, "e" & "a" upstrokes, core rhythm cells, and staccato control.',
    accentHex: '#f97316',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    barClass: 'bg-orange-500',
  },
  {
    id: 'classic',
    shortLabel: 'Classic',
    title: 'Classic Funk Pockets',
    description: 'The "1 & a" pocket, 2/4 backbeat skanks, anticipations, "On the One", and chromatic slides.',
    accentHex: '#fbbf24',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    barClass: 'bg-amber-400',
  },
  {
    id: 'syncopation',
    shortLabel: 'Syncopation',
    title: 'Syncopation & Ghost Notes',
    description: 'Off-beat stabs, tied anticipations, whisper-to-crack dynamics, 3-over-4, and air-strumming.',
    accentHex: '#c084fc',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    barClass: 'bg-purple-400',
  },
  {
    id: 'iconic',
    shortLabel: 'Iconic',
    title: 'Iconic Funk Grooves',
    description: 'Disco chucking, tight-wrist modern funk, Minneapolis bite, New Orleans swing, and P-Funk.',
    accentHex: '#22d3ee',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    barClass: 'bg-cyan-400',
  },
  {
    id: 'single-note',
    shortLabel: 'Riffs',
    title: 'Single-Note & Hybrid Riffs',
    description: 'Muted bubble lines, chord-to-lick interplay, R&B double-stops, octaves, and hybrid comping.',
    accentHex: '#34d399',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    barClass: 'bg-emerald-400',
  },
  {
    id: 'stamina',
    shortLabel: 'Gauntlet',
    title: 'High-Speed & Stamina',
    description: '124 BPM endurance, rapid jazz-funk chord switches, accent displacement, and the final gauntlet.',
    accentHex: '#fb7185',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    barClass: 'bg-rose-400',
  },
];

export const PILLAR_MAP: Record<PillarId, PillarMeta> = Object.fromEntries(
  PILLARS.map((p) => [p.id, p])
) as Record<PillarId, PillarMeta>;

export const ALL_ROUTINES: FunkRoutine[] = [
  ...ENGINE_ROUTINES,
  ...CLASSIC_ROUTINES,
  ...SYNCOPATION_ROUTINES,
  ...ICONIC_ROUTINES,
  ...SINGLE_NOTE_ROUTINES,
  ...STAMINA_ROUTINES,
];

export function getRoutineById(id: string): FunkRoutine | undefined {
  return ALL_ROUTINES.find((r) => r.id === id);
}

/**
 * Recommends the next progressive 10-minute routine:
 * picks the first uncompleted routine in order, or cycles through the least-recently practiced one.
 */
export function pickDailyRoutine(progress: ProgressState): FunkRoutine {
  const completedSet = new Set(progress.completedRoutineIds);
  const nextUncompleted = ALL_ROUTINES.find((r) => !completedSet.has(r.id));
  if (nextUncompleted) return nextUncompleted;

  if (progress.sessions.length === 0) return ALL_ROUTINES[0];

  const lastPlayed: Record<string, number> = {};
  for (const s of progress.sessions) {
    lastPlayed[s.routineId] = Math.max(lastPlayed[s.routineId] ?? 0, s.timestamp);
  }
  return [...ALL_ROUTINES].sort(
    (a, b) => (lastPlayed[a.id] ?? 0) - (lastPlayed[b.id] ?? 0)
  )[0];
}
