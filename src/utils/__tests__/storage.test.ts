import { describe, expect, it } from 'vitest';
import {
  computeUpdatedStreak,
  createEmptyProgress,
  exportProgressJson,
  importProgressJson,
  recordSession,
  toggleFavorite,
  updatePersonalBest,
} from '../storage';

describe('progress storage helpers', () => {
  it('only raises personal best BPM', () => {
    let p = createEmptyProgress();
    p = updatePersonalBest(p, 'PE-01', 90);
    expect(p.personalBests['PE-01']).toBe(90);

    p = updatePersonalBest(p, 'PE-01', 82);
    expect(p.personalBests['PE-01']).toBe(90);

    p = updatePersonalBest(p, 'PE-01', 102);
    expect(p.personalBests['PE-01']).toBe(102);
  });

  it('toggles favorites cleanly', () => {
    let p = createEmptyProgress();
    p = toggleFavorite(p, 'CF-01');
    expect(p.favoriteRoutineIds).toEqual(['CF-01']);

    p = toggleFavorite(p, 'CF-01');
    expect(p.favoriteRoutineIds).toEqual([]);
  });

  it('records sessions, deduplicates completions, and updates streaks', () => {
    let p = createEmptyProgress();
    p = recordSession(p, {
      routineId: 'PE-01',
      durationSec: 600,
      maxBpm: 92,
      completedFull: true,
      now: new Date('2026-12-24T10:00:00'),
    });
    expect(p.completedRoutineIds).toEqual(['PE-01']);
    expect(p.totalPracticeSec).toBe(600);
    expect(p.streakDays).toBe(1);

    // Same day duplicate completion
    p = recordSession(p, {
      routineId: 'PE-01',
      durationSec: 300,
      maxBpm: 96,
      completedFull: true,
      now: new Date('2026-12-24T18:00:00'),
    });
    expect(p.completedRoutineIds).toEqual(['PE-01']);
    expect(p.personalBests['PE-01']).toBe(96);
    expect(p.totalPracticeSec).toBe(900);
    expect(p.streakDays).toBe(1);

    // Next day increments streak
    p = recordSession(p, {
      routineId: 'PE-02',
      durationSec: 600,
      maxBpm: 90,
      completedFull: true,
      now: new Date('2026-12-25T10:00:00'),
    });
    expect(p.streakDays).toBe(2);
    expect(p.completedRoutineIds).toEqual(['PE-01', 'PE-02']);
  });

  it('resets streak after a missed day', () => {
    expect(computeUpdatedStreak('2026-12-20', 5, '2026-12-25')).toBe(1);
    expect(computeUpdatedStreak('2026-12-24', 5, '2026-12-25')).toBe(6);
  });

  it('round-trips JSON export and import', () => {
    let p = createEmptyProgress();
    p = updatePersonalBest(p, 'IG-01', 114);
    p = toggleFavorite(p, 'IG-01');
    const json = exportProgressJson(p);
    const restored = importProgressJson(json);
    expect(restored).toEqual(p);
  });
});
