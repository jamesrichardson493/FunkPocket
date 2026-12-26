import { describe, expect, it } from 'vitest';
import { ALL_ROUTINES, PILLARS } from '../routines';
import { buildMeasure } from '../tabDsl';

describe('FunkPocket 30 progressive routines library', () => {
  it('contains exactly 30 unique routines (6 pillars × 5)', () => {
    expect(PILLARS).toHaveLength(6);
    expect(ALL_ROUTINES).toHaveLength(30);

    const ids = new Set(ALL_ROUTINES.map((r) => r.id));
    expect(ids.size).toBe(30);

    for (const pillar of PILLARS) {
      const count = ALL_ROUTINES.filter((r) => r.pillar === pillar.id).length;
      expect(count).toBe(5);
    }
  });

  it('every routine has 4 progressive stages summing to exactly 10 minutes (600s)', () => {
    const stageIds = new Set<string>();

    for (const routine of ALL_ROUTINES) {
      expect(routine.stages).toHaveLength(4);
      const totalSec = routine.stages.reduce((sum, s) => sum + s.durationSec, 0);
      expect(totalSec, `${routine.id} total duration`).toBe(600);

      expect(routine.stages.map((s) => s.stageNumber)).toEqual([1, 2, 3, 4]);
      expect(routine.stages.map((s) => s.difficulty)).toEqual([1, 2, 3, 4]);

      // Target BPM must increase monotonically across stages 1 -> 4
      for (let i = 1; i < routine.stages.length; i++) {
        expect(
          routine.stages[i].targetBpm,
          `${routine.id} stage ${i + 1} bpm`
        ).toBeGreaterThanOrEqual(routine.stages[i - 1].targetBpm);
      }

      expect(routine.stages[0].targetBpm).toBe(routine.bpmRange[0]);
      expect(routine.stages[3].targetBpm).toBe(routine.bpmRange[1]);

      for (const stage of routine.stages) {
        expect(stageIds.has(stage.id)).toBe(false);
        stageIds.add(stage.id);
        expect(stage.measures.length).toBeGreaterThanOrEqual(2);
        expect(stage.coachingTip.length).toBeGreaterThan(20);
      }
    }

    expect(stageIds.size).toBe(120);
  });

  it('every measure has 16 valid alternating D/U 16th steps and valid frets/strings', () => {
    for (const routine of ALL_ROUTINES) {
      for (const stage of routine.stages) {
        for (const measure of stage.measures) {
          expect(measure.steps).toHaveLength(16);
          measure.steps.forEach((step, idx) => {
            expect(step.slot).toBe(idx);
            expect(step.strum).toBe(idx % 2 === 0 ? 'D' : 'U');
            if (step.kind === 'chord' || step.kind === 'chuck') {
              expect(step.notes.length).toBeGreaterThan(0);
              expect(step.duration16ths).toBeGreaterThanOrEqual(1);
            } else {
              expect(step.duration16ths).toBe(0);
            }
            for (const note of step.notes) {
              expect(note.string).toBeGreaterThanOrEqual(1);
              expect(note.string).toBeLessThanOrEqual(6);
              if (note.fret !== 'x') {
                expect(note.fret).toBeGreaterThanOrEqual(0);
                expect(note.fret).toBeLessThanOrEqual(24);
              }
            }
          });
        }
      }
    }
  });

  it('tabDsl computes ties accurately and rejects malformed patterns', () => {
    const m = buildMeasure('E9', 'C> ~ ~ T. | . . . . | X x x x | C> ~ x x');
    expect(m.steps[0].duration16ths).toBe(3);
    expect(m.steps[1].kind).toBe('tie');
    expect(m.steps[2].kind).toBe('tie');
    expect(m.steps[12].duration16ths).toBe(2);

    expect(() => buildMeasure('E9', 'C . .')).toThrow();
    expect(() => buildMeasure('E9', '~ . . . | . . . . | . . . . | . . . .')).toThrow();
    expect(() => buildMeasure('E9', 'C . ~ . | . . . . | . . . . | . . . .')).toThrow();
  });
});
