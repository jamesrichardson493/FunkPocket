import { describe, expect, it } from 'vitest';
import {
  ALL_LESSONS,
  ALL_ROUTINES,
  getLessonById,
  getLessonsForModule,
  getNextLesson,
  getPrevLesson,
  pickNextLesson,
  PILLARS,
} from '../routines';
import { createEmptyProgress } from '../../utils/storage';
import { buildMeasure } from '../tabDsl';

describe('FunkPocket 120 standalone single lessons', () => {
  it('flattens 30 modules × 4 into exactly 120 sequentially numbered unique lessons', () => {
    expect(PILLARS).toHaveLength(6);
    expect(ALL_ROUTINES).toHaveLength(30);
    expect(ALL_LESSONS).toHaveLength(120);

    const ids = new Set(ALL_LESSONS.map((l) => l.id));
    expect(ids.size).toBe(120);

    ALL_LESSONS.forEach((lesson, idx) => {
      expect(lesson.lessonNumber).toBe(idx + 1);
      expect(lesson.measures.length).toBeGreaterThanOrEqual(2);
      expect(lesson.coachingTip.length).toBeGreaterThan(20);
      expect(lesson.recommendedDurationSec).toBeGreaterThan(0);
    });

    for (const pillar of PILLARS) {
      const count = ALL_LESSONS.filter((l) => l.pillar === pillar.id).length;
      expect(count).toBe(20);
    }
  });

  it('supports lookup, module grouping, prev/next navigation, and next-lesson picking', () => {
    const first = ALL_LESSONS[0];
    const second = ALL_LESSONS[1];
    const last = ALL_LESSONS[ALL_LESSONS.length - 1];

    expect(getLessonById(first.id)?.title).toBe(first.title);
    expect(getPrevLesson(first.id)).toBeUndefined();
    expect(getNextLesson(first.id)?.id).toBe(second.id);
    expect(getPrevLesson(second.id)?.id).toBe(first.id);
    expect(getNextLesson(last.id)).toBeUndefined();

    expect(getLessonsForModule('PE-01')).toHaveLength(4);

    const empty = createEmptyProgress();
    expect(pickNextLesson(empty).id).toBe(first.id);

    const withFirstDone = { ...empty, completedLessonIds: [first.id] };
    expect(pickNextLesson(withFirstDone).id).toBe(second.id);
  });

  it('keeps source module BPM progressions valid (monotonic 1→4, 600s total per series)', () => {
    for (const routine of ALL_ROUTINES) {
      expect(routine.stages).toHaveLength(4);
      const totalSec = routine.stages.reduce((sum, s) => sum + s.durationSec, 0);
      expect(totalSec, `${routine.id} total duration`).toBe(600);
      expect(routine.stages.map((s) => s.difficulty)).toEqual([1, 2, 3, 4]);

      for (let i = 1; i < routine.stages.length; i++) {
        expect(routine.stages[i].targetBpm).toBeGreaterThanOrEqual(
          routine.stages[i - 1].targetBpm
        );
      }
    }
  });

  it('every lesson measure has 16 valid alternating D/U 16th steps and valid frets/strings', () => {
    for (const lesson of ALL_LESSONS) {
      for (const measure of lesson.measures) {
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
