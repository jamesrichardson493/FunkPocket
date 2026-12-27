export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6;

export interface TabNote {
  string: GuitarString;
  fret: number | 'x';
}

export type StepKind = 'chord' | 'chuck' | 'rest' | 'tie';
export type StrumDir = 'D' | 'U';
export type StepTechnique = 'slide-up' | 'slide-down' | 'hammer' | 'pull';

export interface FunkStep {
  slot: number; // 0..15 ("1 e & a 2 e & a 3 e & a 4 e & a")
  kind: StepKind;
  notes: TabNote[];
  strum: StrumDir; // even slots = D, odd slots = U (constant 16th-note pendulum)
  accent?: boolean;
  staccato?: boolean;
  technique?: StepTechnique;
  duration16ths: number; // 1 for standard 16th, 2+ for ties, 0 for rest/tie continuation
}

export interface FunkMeasure {
  chord: string;
  voicingLabel?: string;
  steps: FunkStep[]; // always length 16
}

export type MetronomeSound =
  | 'woodblock'
  | 'rimclick'
  | 'backbeat-2-4'
  | 'funk-kit'
  | 'muted';

export type SubdivisionMode = 'quarter' | 'eighth' | 'sixteenth';

export interface AutoRampConfig {
  enabled: boolean;
  bpmStep: number;
  everyBars: number;
}

export type PillarId =
  | 'engine'
  | 'classic'
  | 'syncopation'
  | 'iconic'
  | 'single-note'
  | 'stamina';

export interface PillarMeta {
  id: PillarId;
  shortLabel: string;
  title: string;
  description: string;
  accentHex: string;
  badgeClass: string;
  barClass: string;
}

export interface RoutineStage {
  id: string;
  stageNumber: 1 | 2 | 3 | 4;
  title: string;
  durationSec: number;
  difficulty: 1 | 2 | 3 | 4;
  targetBpm: number;
  recommendedSubdivision: SubdivisionMode;
  coachingTip: string;
  focusTag: string;
  measures: FunkMeasure[];
}

/**
 * Authoring/grouping container for a 4-part module series (30 series × 4 = 120 standalone lessons).
 */
export interface FunkRoutine {
  id: string;
  pillar: PillarId;
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  keyCenter: string;
  chordSummary: string;
  bpmRange: [number, number];
  swingDefault?: number;
  stages: [RoutineStage, RoutineStage, RoutineStage, RoutineStage];
}

/**
 * Standalone single-topic lesson — one focused screen, independently checkable as mastered.
 */
export interface FunkLesson {
  id: string; // e.g. 'PE-01-S1'
  lessonNumber: number; // 1..120
  moduleId: string; // e.g. 'PE-01'
  moduleTitle: string;
  moduleSubtitle: string;
  partNumber: 1 | 2 | 3 | 4;
  pillar: PillarId;
  level: 1 | 2 | 3 | 4 | 5;
  difficulty: 1 | 2 | 3 | 4;
  title: string;
  keyCenter: string;
  chordSummary: string;
  targetBpm: number;
  recommendedDurationSec: number;
  recommendedSubdivision: SubdivisionMode;
  swingDefault?: number;
  focusTag: string;
  coachingTip: string;
  measures: FunkMeasure[];
}

export interface PracticeSessionRecord {
  id: string;
  lessonId: string;
  dateIso: string; // YYYY-MM-DD
  timestamp: number;
  durationSec: number;
  maxBpm: number;
  completedFull: boolean;
}

export interface ProgressState {
  personalBests: Record<string, number>;
  completedLessonIds: string[];
  favoriteLessonIds: string[];
  totalPracticeSec: number;
  sessions: PracticeSessionRecord[];
  streakDays: number;
  lastPracticeDate: string | null;
}

export type AppView = 'library' | 'studio' | 'lab' | 'progress';
