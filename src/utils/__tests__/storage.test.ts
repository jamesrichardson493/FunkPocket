import { describe, expect, it } from 'vitest';
import {
  computeUpdatedStreak,
  createEmptyProgress,
  exportProgressJson,
  importAndMergeProgressJson,
  importProgressJson,
  mergeProgress,
  recordLessonSession,
  toggleFavoriteLesson,
  toggleLessonCompleted,
  updateLessonPersonalBest,
} from '../storage';

describe('single-lesson progress storage helpers', () => {
  it('only raises personal best BPM per lesson', () => {
    let p = createEmptyProgress();
    p = updateLessonPersonalBest(p, 'PE-01-S1', 80);
    expect(p.personalBests['PE-01-S1']).toBe(80);

    p = updateLessonPersonalBest(p, 'PE-01-S1', 74);
    expect(p.personalBests['PE-01-S1']).toBe(80);

    p = updateLessonPersonalBest(p, 'PE-01-S1', 92);
    expect(p.personalBests['PE-01-S1']).toBe(92);
  });

  it('toggles single-lesson completion on and off and updates streak on check-off', () => {
    let p = createEmptyProgress();
    p = toggleLessonCompleted(p, 'PE-01-S1', new Date('2026-12-26T10:00:00'));
    expect(p.completedLessonIds).toEqual(['PE-01-S1']);
    expect(p.streakDays).toBe(1);
    expect(p.lastPracticeDate).toBe('2026-12-26');

    // Uncheck leaves streak intact and removes lesson id
    p = toggleLessonCompleted(p, 'PE-01-S1', new Date('2026-12-26T11:00:00'));
    expect(p.completedLessonIds).toEqual([]);
    expect(p.streakDays).toBe(1);

    // Next day check-off increments streak
    p = toggleLessonCompleted(p, 'PE-01-S2', new Date('2026-12-27T09:00:00'));
    expect(p.completedLessonIds).toEqual(['PE-01-S2']);
    expect(p.streakDays).toBe(2);
  });

  it('toggles favorite single lessons cleanly', () => {
    let p = createEmptyProgress();
    p = toggleFavoriteLesson(p, 'CF-01-S2');
    expect(p.favoriteLessonIds).toEqual(['CF-01-S2']);

    p = toggleFavoriteLesson(p, 'CF-01-S2');
    expect(p.favoriteLessonIds).toEqual([]);
  });

  it('records sessions, deduplicates completions, and updates streaks', () => {
    let p = createEmptyProgress();
    p = recordLessonSession(p, {
      lessonId: 'PE-01-S1',
      durationSec: 180,
      maxBpm: 76,
      markCompleted: true,
      now: new Date('2026-12-24T10:00:00'),
    });
    expect(p.completedLessonIds).toEqual(['PE-01-S1']);
    expect(p.totalPracticeSec).toBe(180);
    expect(p.streakDays).toBe(1);

    // Same day duplicate completion
    p = recordLessonSession(p, {
      lessonId: 'PE-01-S1',
      durationSec: 120,
      maxBpm: 82,
      markCompleted: true,
      now: new Date('2026-12-24T18:00:00'),
    });
    expect(p.completedLessonIds).toEqual(['PE-01-S1']);
    expect(p.personalBests['PE-01-S1']).toBe(82);
    expect(p.totalPracticeSec).toBe(300);
    expect(p.streakDays).toBe(1);

    // Partial practice without marking completed
    p = recordLessonSession(p, {
      lessonId: 'PE-01-S2',
      durationSec: 60,
      maxBpm: 80,
      markCompleted: false,
      now: new Date('2026-12-25T10:00:00'),
    });
    expect(p.completedLessonIds).toEqual(['PE-01-S1']);
    expect(p.streakDays).toBe(2);
    expect(p.personalBests['PE-01-S2']).toBe(80);
  });

  it('migrates legacy routine-level backups to single-lesson IDs cleanly', () => {
    const migrated = mergeProgress({
      completedRoutineIds: ['PE-01'],
      favoriteRoutineIds: ['CF-01'],
      sessions: [
        {
          id: 'old-1',
          routineId: 'PE-01',
          dateIso: '2026-12-25',
          timestamp: 1234,
          durationSec: 600,
          maxBpm: 92,
          completedFull: true,
        },
      ],
    });
    expect(migrated.completedLessonIds).toEqual([
      'PE-01-S1',
      'PE-01-S2',
      'PE-01-S3',
      'PE-01-S4',
    ]);
    expect(migrated.favoriteLessonIds).toEqual(['CF-01-S1']);
    expect(migrated.sessions[0].lessonId).toBe('PE-01-S1');

    // Empty completedLessonIds array must NOT re-trigger legacy expansion
    const uncheckedAll = mergeProgress({
      completedLessonIds: [],
      completedRoutineIds: ['PE-01'],
    });
    expect(uncheckedAll.completedLessonIds).toEqual([]);
  });

  it('resets streak after a missed day', () => {
    expect(computeUpdatedStreak('2026-12-20', 5, '2026-12-25')).toBe(1);
    expect(computeUpdatedStreak('2026-12-24', 5, '2026-12-25')).toBe(6);
  });

  it('round-trips JSON export and import', () => {
    let p = createEmptyProgress();
    p = updateLessonPersonalBest(p, 'IG-01-S3', 107);
    p = toggleFavoriteLesson(p, 'IG-01-S3');
    p = toggleLessonCompleted(p, 'IG-01-S3', new Date('2026-12-27T10:00:00'));
    const json = exportProgressJson(p);
    const restored = importProgressJson(json);
    expect(restored).toEqual(p);
  });

  it('smart-merges disjoint device backups idempotently and unwraps unified Hub bundles', () => {
    let deviceA = createEmptyProgress();
    deviceA = toggleFavoriteLesson(deviceA, 'PE-01-S1');
    deviceA = recordLessonSession(deviceA, {
      lessonId: 'PE-01-S1',
      durationSec: 180,
      maxBpm: 92,
      markCompleted: true,
      now: new Date('2026-12-26T10:00:00'),
    });

    let deviceB = createEmptyProgress();
    deviceB = toggleFavoriteLesson(deviceB, 'CF-01-S2');
    deviceB = updateLessonPersonalBest(deviceB, 'PE-01-S1', 108);
    deviceB = recordLessonSession(deviceB, {
      lessonId: 'CF-01-S2',
      durationSec: 240,
      maxBpm: 112,
      markCompleted: true,
      now: new Date('2026-12-27T10:00:00'),
    });

    const exportedB = exportProgressJson(deviceB);
    expect(JSON.parse(exportedB).appId).toBe('funkpocket');

    const mergedOnce = importAndMergeProgressJson(deviceA, exportedB);
    expect(mergedOnce.completedLessonIds).toEqual(['PE-01-S1', 'CF-01-S2']);
    expect(mergedOnce.favoriteLessonIds).toEqual(['PE-01-S1', 'CF-01-S2']);
    expect(mergedOnce.personalBests['PE-01-S1']).toBe(108);
    expect(mergedOnce.totalPracticeSec).toBe(420);
    expect(mergedOnce.sessions).toHaveLength(2);
    expect(mergedOnce.streakDays).toBe(2);

    // Idempotent re-import
    const mergedTwice = importAndMergeProgressJson(mergedOnce, exportedB);
    expect(mergedTwice.totalPracticeSec).toBe(420);
    expect(mergedTwice.sessions).toHaveLength(2);

    // Unwraps unified Hub bundle
    const hubBundle = JSON.stringify({
      bundleType: 'guitar-practice-hub-backup',
      version: 1,
      apps: {
        funkpocket: {
          completedLessonIds: ['IG-01-S1'],
          favoriteLessonIds: [],
          personalBests: { 'IG-01-S1': 116 },
          totalPracticeSec: 120,
          sessions: [],
          streakDays: 1,
          lastPracticeDate: '2026-12-28',
        },
      },
    });
    const fromBundle = importAndMergeProgressJson(mergedTwice, hubBundle);
    expect(fromBundle.completedLessonIds).toEqual(['PE-01-S1', 'CF-01-S2', 'IG-01-S1']);
    expect(fromBundle.streakDays).toBe(3);
  });
});
