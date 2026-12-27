import type { FunkLesson, FunkRoutine, PillarId, PillarMeta, ProgressState } from '../../types/funk';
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

/** Module series metadata alias used for grouping single lessons in the Library. */
export const ALL_MODULES: FunkRoutine[] = ALL_ROUTINES;

/**
 * Deterministic flat list of all 120 standalone single-topic lessons (30 series × 4 parts).
 * Every lesson owns one focused screen and can be independently checked off as mastered.
 */
export const ALL_LESSONS: FunkLesson[] = (() => {
  let num = 1;
  const lessons: FunkLesson[] = [];
  for (const routine of ALL_ROUTINES) {
    for (const stage of routine.stages) {
      lessons.push({
        id: stage.id,
        lessonNumber: num++,
        moduleId: routine.id,
        moduleTitle: routine.title,
        moduleSubtitle: routine.subtitle,
        partNumber: stage.stageNumber,
        pillar: routine.pillar,
        level: routine.level,
        difficulty: stage.difficulty,
        title: stage.title,
        keyCenter: routine.keyCenter,
        chordSummary: routine.chordSummary,
        targetBpm: stage.targetBpm,
        recommendedDurationSec: stage.durationSec,
        recommendedSubdivision: stage.recommendedSubdivision,
        swingDefault: routine.swingDefault,
        focusTag: stage.focusTag,
        coachingTip: stage.coachingTip,
        measures: stage.measures,
      });
    }
  }
  return lessons;
})();

const LESSON_INDEX_BY_ID = new Map<string, number>(
  ALL_LESSONS.map((lesson, idx) => [lesson.id, idx])
);

export function getRoutineById(id: string): FunkRoutine | undefined {
  return ALL_ROUTINES.find((r) => r.id === id);
}

export function getLessonById(id: string): FunkLesson | undefined {
  const idx = LESSON_INDEX_BY_ID.get(id);
  return idx !== undefined ? ALL_LESSONS[idx] : undefined;
}

export function getPrevLesson(id: string): FunkLesson | undefined {
  const idx = LESSON_INDEX_BY_ID.get(id);
  if (idx === undefined || idx <= 0) return undefined;
  return ALL_LESSONS[idx - 1];
}

export function getNextLesson(id: string): FunkLesson | undefined {
  const idx = LESSON_INDEX_BY_ID.get(id);
  if (idx === undefined || idx >= ALL_LESSONS.length - 1) return undefined;
  return ALL_LESSONS[idx + 1];
}

export function getLessonsForModule(moduleId: string): FunkLesson[] {
  return ALL_LESSONS.filter((l) => l.moduleId === moduleId);
}

/**
 * Recommends the next single lesson to master:
 * returns the first uncompleted lesson in order, or cycles through the least-recently practiced one.
 */
export function pickNextLesson(progress: ProgressState): FunkLesson {
  const completedSet = new Set(progress.completedLessonIds);
  const nextUncompleted = ALL_LESSONS.find((l) => !completedSet.has(l.id));
  if (nextUncompleted) return nextUncompleted;

  if (progress.sessions.length === 0) return ALL_LESSONS[0];

  const lastPlayed: Record<string, number> = {};
  for (const s of progress.sessions) {
    lastPlayed[s.lessonId] = Math.max(lastPlayed[s.lessonId] ?? 0, s.timestamp);
  }
  return [...ALL_LESSONS].sort(
    (a, b) => (lastPlayed[a.id] ?? 0) - (lastPlayed[b.id] ?? 0)
  )[0];
}
