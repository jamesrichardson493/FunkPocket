import type { PracticeSessionRecord, ProgressState } from '../types/funk';

export const STORAGE_KEY = 'funkpocket_progress_v1';

export function createEmptyProgress(): ProgressState {
  return {
    personalBests: {},
    completedRoutineIds: [],
    favoriteRoutineIds: [],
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
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return mergeProgress(parsed);
  } catch {
    return createEmptyProgress();
  }
}

export function mergeProgress(parsed: Partial<ProgressState>): ProgressState {
  return {
    personalBests:
      parsed.personalBests && typeof parsed.personalBests === 'object'
        ? { ...parsed.personalBests }
        : {},
    completedRoutineIds: Array.isArray(parsed.completedRoutineIds)
      ? Array.from(new Set(parsed.completedRoutineIds.filter((id) => typeof id === 'string')))
      : [],
    favoriteRoutineIds: Array.isArray(parsed.favoriteRoutineIds)
      ? Array.from(new Set(parsed.favoriteRoutineIds.filter((id) => typeof id === 'string')))
      : [],
    totalPracticeSec:
      typeof parsed.totalPracticeSec === 'number' && Number.isFinite(parsed.totalPracticeSec)
        ? Math.max(0, Math.floor(parsed.totalPracticeSec))
        : 0,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 120) : [],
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

export function updatePersonalBest(
  state: ProgressState,
  routineId: string,
  bpm: number
): ProgressState {
  const rounded = Math.round(bpm);
  const existing = state.personalBests[routineId] ?? 0;
  if (rounded <= existing) return state;
  return {
    ...state,
    personalBests: {
      ...state.personalBests,
      [routineId]: rounded,
    },
  };
}

export function toggleFavorite(state: ProgressState, routineId: string): ProgressState {
  const exists = state.favoriteRoutineIds.includes(routineId);
  const nextFavorites = exists
    ? state.favoriteRoutineIds.filter((id) => id !== routineId)
    : [...state.favoriteRoutineIds, routineId];
  return {
    ...state,
    favoriteRoutineIds: nextFavorites,
  };
}

export function recordSession(
  state: ProgressState,
  params: {
    routineId: string;
    durationSec: number;
    maxBpm: number;
    completedFull: boolean;
    now?: Date;
  }
): ProgressState {
  const now = params.now ?? new Date();
  const todayIso = getTodayIso(now);
  const cleanDuration = Math.max(0, Math.floor(params.durationSec));
  const cleanBpm = Math.round(params.maxBpm);

  const session: PracticeSessionRecord = {
    id: `${params.routineId}-${now.getTime()}`,
    routineId: params.routineId,
    dateIso: todayIso,
    timestamp: now.getTime(),
    durationSec: cleanDuration,
    maxBpm: cleanBpm,
    completedFull: params.completedFull,
  };

  const nextCompleted =
    params.completedFull && !state.completedRoutineIds.includes(params.routineId)
      ? [...state.completedRoutineIds, params.routineId]
      : state.completedRoutineIds;

  const existingPb = state.personalBests[params.routineId] ?? 0;
  const nextPersonalBests =
    cleanBpm > existingPb
      ? { ...state.personalBests, [params.routineId]: cleanBpm }
      : state.personalBests;

  return {
    ...state,
    personalBests: nextPersonalBests,
    completedRoutineIds: nextCompleted,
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
  const parsed = JSON.parse(jsonText) as Partial<ProgressState>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup JSON');
  }
  return mergeProgress(parsed);
}
