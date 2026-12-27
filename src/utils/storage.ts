import type { PracticeSessionRecord, ProgressState } from '../types/funk';

export const STORAGE_KEY = 'funkpocket_progress_v1';

const STAGE_SUFFIXES = ['S1', 'S2', 'S3', 'S4'] as const;

interface LegacySessionRecord {
  id?: string;
  lessonId?: string;
  routineId?: string;
  dateIso?: string;
  timestamp?: number;
  durationSec?: number;
  maxBpm?: number;
  completedFull?: boolean;
}

interface LegacyProgressInput {
  personalBests?: Record<string, number>;
  completedLessonIds?: string[];
  completedRoutineIds?: string[];
  favoriteLessonIds?: string[];
  favoriteRoutineIds?: string[];
  totalPracticeSec?: number;
  sessions?: LegacySessionRecord[];
  streakDays?: number;
  lastPracticeDate?: string | null;
}

function isStageLessonId(id: string): boolean {
  return /-S[1-4]$/.test(id);
}

function expandLegacyIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    if (isStageLessonId(raw)) {
      out.push(raw);
    } else {
      for (const suffix of STAGE_SUFFIXES) {
        out.push(`${raw}-${suffix}`);
      }
    }
  }
  return Array.from(new Set(out));
}

export function createEmptyProgress(): ProgressState {
  return {
    personalBests: {},
    completedLessonIds: [],
    favoriteLessonIds: [],
    totalPracticeSec: 0,
    sessions: [],
    streakDays: 0,
    lastPracticeDate: null,
  };
}

export function getTodayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeUpdatedStreak(
  lastPracticeDate: string | null,
  currentStreak: number,
  todayIso: string
): number {
  if (!lastPracticeDate) return 1;
  if (lastPracticeDate === todayIso) return Math.max(1, currentStreak);

  const prev = new Date(`${lastPracticeDate}T00:00:00`);
  const today = new Date(`${todayIso}T00:00:00`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return Math.max(1, currentStreak) + 1;
  return 1;
}

export function loadProgress(): ProgressState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as LegacyProgressInput;
    return mergeProgress(parsed);
  } catch {
    return createEmptyProgress();
  }
}

export function mergeProgress(parsed: LegacyProgressInput): ProgressState {
  // Backwards-compatible migration: only expand legacy routine IDs when the new field is absent
  const completedLessonIds = Array.isArray(parsed.completedLessonIds)
    ? Array.from(new Set(parsed.completedLessonIds.filter((id) => typeof id === 'string')))
    : expandLegacyIds(parsed.completedRoutineIds);

  const favoriteLessonIds = Array.isArray(parsed.favoriteLessonIds)
    ? Array.from(new Set(parsed.favoriteLessonIds.filter((id) => typeof id === 'string')))
    : Array.isArray(parsed.favoriteRoutineIds)
    ? Array.from(
        new Set(
          parsed.favoriteRoutineIds
            .filter((id): id is string => typeof id === 'string')
            .map((id) => (isStageLessonId(id) ? id : `${id}-S1`))
        )
      )
    : [];

  const sessions: PracticeSessionRecord[] = Array.isArray(parsed.sessions)
    ? parsed.sessions
        .filter((s): s is LegacySessionRecord => Boolean(s && typeof s === 'object'))
        .map((s) => {
          const rawId =
            typeof s.lessonId === 'string'
              ? s.lessonId
              : typeof s.routineId === 'string'
              ? isStageLessonId(s.routineId)
                ? s.routineId
                : `${s.routineId}-S1`
              : '';
          return {
            id: typeof s.id === 'string' ? s.id : `${rawId}-${s.timestamp ?? 0}`,
            lessonId: rawId,
            dateIso: typeof s.dateIso === 'string' ? s.dateIso : getTodayIso(),
            timestamp: typeof s.timestamp === 'number' ? s.timestamp : 0,
            durationSec:
              typeof s.durationSec === 'number' && Number.isFinite(s.durationSec)
                ? Math.max(0, Math.floor(s.durationSec))
                : 0,
            maxBpm:
              typeof s.maxBpm === 'number' && Number.isFinite(s.maxBpm)
                ? Math.round(s.maxBpm)
                : 0,
            completedFull: Boolean(s.completedFull),
          };
        })
        .filter((s) => s.lessonId !== '')
        .slice(0, 120)
    : [];

  return {
    personalBests:
      parsed.personalBests && typeof parsed.personalBests === 'object'
        ? { ...parsed.personalBests }
        : {},
    completedLessonIds,
    favoriteLessonIds,
    totalPracticeSec:
      typeof parsed.totalPracticeSec === 'number' && Number.isFinite(parsed.totalPracticeSec)
        ? Math.max(0, Math.floor(parsed.totalPracticeSec))
        : 0,
    sessions,
    streakDays:
      typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays)
        ? Math.max(0, Math.floor(parsed.streakDays))
        : 0,
    lastPracticeDate:
      typeof parsed.lastPracticeDate === 'string' ? parsed.lastPracticeDate : null,
  };
}

export function saveProgress(state: ProgressState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function updateLessonPersonalBest(
  state: ProgressState,
  lessonId: string,
  bpm: number
): ProgressState {
  const rounded = Math.round(bpm);
  const existing = state.personalBests[lessonId] ?? 0;
  if (rounded <= existing) return state;
  return {
    ...state,
    personalBests: {
      ...state.personalBests,
      [lessonId]: rounded,
    },
  };
}

export function toggleFavoriteLesson(state: ProgressState, lessonId: string): ProgressState {
  const exists = state.favoriteLessonIds.includes(lessonId);
  const nextFavorites = exists
    ? state.favoriteLessonIds.filter((id) => id !== lessonId)
    : [...state.favoriteLessonIds, lessonId];
  return {
    ...state,
    favoriteLessonIds: nextFavorites,
  };
}

export function toggleLessonCompleted(
  state: ProgressState,
  lessonId: string,
  now = new Date()
): ProgressState {
  const exists = state.completedLessonIds.includes(lessonId);
  if (exists) {
    return {
      ...state,
      completedLessonIds: state.completedLessonIds.filter((id) => id !== lessonId),
    };
  }
  const todayIso = getTodayIso(now);
  return {
    ...state,
    completedLessonIds: [...state.completedLessonIds, lessonId],
    streakDays: computeUpdatedStreak(state.lastPracticeDate, state.streakDays, todayIso),
    lastPracticeDate: todayIso,
  };
}

export function recordLessonSession(
  state: ProgressState,
  params: {
    lessonId: string;
    durationSec: number;
    maxBpm: number;
    markCompleted: boolean;
    now?: Date;
  }
): ProgressState {
  const now = params.now ?? new Date();
  const todayIso = getTodayIso(now);
  const cleanDuration = Math.max(0, Math.floor(params.durationSec));
  const cleanBpm = Math.round(params.maxBpm);

  const session: PracticeSessionRecord = {
    id: `${params.lessonId}-${now.getTime()}`,
    lessonId: params.lessonId,
    dateIso: todayIso,
    timestamp: now.getTime(),
    durationSec: cleanDuration,
    maxBpm: cleanBpm,
    completedFull: params.markCompleted,
  };

  const nextCompleted =
    params.markCompleted && !state.completedLessonIds.includes(params.lessonId)
      ? [...state.completedLessonIds, params.lessonId]
      : state.completedLessonIds;

  const existingPb = state.personalBests[params.lessonId] ?? 0;
  const nextPersonalBests =
    cleanBpm > existingPb
      ? { ...state.personalBests, [params.lessonId]: cleanBpm }
      : state.personalBests;

  return {
    ...state,
    personalBests: nextPersonalBests,
    completedLessonIds: nextCompleted,
    totalPracticeSec: state.totalPracticeSec + cleanDuration,
    sessions: [session, ...state.sessions].slice(0, 120),
    streakDays: computeUpdatedStreak(state.lastPracticeDate, state.streakDays, todayIso),
    lastPracticeDate: todayIso,
  };
}

export function exportProgressJson(state: ProgressState): string {
  return JSON.stringify(state, null, 2);
}

export function importProgressJson(jsonText: string): ProgressState {
  const parsed = JSON.parse(jsonText) as LegacyProgressInput;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup JSON');
  }
  return mergeProgress(parsed);
}
