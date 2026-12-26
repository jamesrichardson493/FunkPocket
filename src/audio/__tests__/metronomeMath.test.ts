import { describe, expect, it } from 'vitest';
import {
  clampBpm,
  computeBeatFlash,
  computePendulumAngle,
  computeSixteenthSwingOffsetSec,
  computeWeightPosition,
  formatTimeMMSS,
  PENDULUM_MAX_ANGLE_DEG,
  PENDULUM_TOTAL_SWEEP_DEG,
  SIXTEENTH_ARC_ANGLES,
} from '../metronomeMath';

describe('150-degree pendulum math', () => {
  it('defines an exact 150-degree total sweep (-75° to +75°)', () => {
    expect(PENDULUM_MAX_ANGLE_DEG).toBe(75);
    expect(PENDULUM_TOTAL_SWEEP_DEG).toBe(150);
  });

  it('hits exact left (-75°), center (0°), and right (+75°) positions', () => {
    expect(computePendulumAngle(0)).toBeCloseTo(-75, 5);
    expect(computePendulumAngle(0.5)).toBeCloseTo(0, 5);
    expect(computePendulumAngle(1)).toBeCloseTo(75, 5);
    expect(computePendulumAngle(1.5)).toBeCloseTo(0, 5);
    expect(computePendulumAngle(2)).toBeCloseTo(-75, 5);
    expect(computePendulumAngle(3)).toBeCloseTo(75, 5);
  });

  it('matches SIXTEENTH_ARC_ANGLES along the forward swing', () => {
    expect(SIXTEENTH_ARC_ANGLES[0]).toBe(-75);
    expect(SIXTEENTH_ARC_ANGLES[1]).toBeCloseTo(computePendulumAngle(0.25), 2);
    expect(SIXTEENTH_ARC_ANGLES[2]).toBe(0);
    expect(SIXTEENTH_ARC_ANGLES[3]).toBeCloseTo(computePendulumAngle(0.75), 2);
    expect(SIXTEENTH_ARC_ANGLES[4]).toBe(75);
  });

  it('computes beat flashes correctly across left, right, and center lanterns', () => {
    const b1 = computeBeatFlash(0, 4);
    expect(b1.isBeatOne).toBe(true);
    expect(b1.leftIntensity).toBeCloseTo(1, 5);
    expect(b1.rightIntensity).toBe(0);

    const b2 = computeBeatFlash(1, 4);
    expect(b2.isBeatOne).toBe(false);
    expect(b2.leftIntensity).toBe(0);
    expect(b2.rightIntensity).toBeCloseTo(1, 5);

    const eighth = computeBeatFlash(0.5, 4);
    expect(eighth.centerIntensity).toBeCloseTo(1, 5);

    const countIn = computeBeatFlash(-0.5, 4);
    expect(countIn.leftIntensity).toBe(0);
    expect(countIn.rightIntensity).toBe(0);
    expect(countIn.centerIntensity).toBe(0);
  });

  it('shifts only odd 16th subdivisions (e & a) for pocket swing', () => {
    expect(computeSixteenthSwingOffsetSec(0, 100, 0.2)).toBe(0);
    expect(computeSixteenthSwingOffsetSec(2, 100, 0.2)).toBe(0);
    expect(computeSixteenthSwingOffsetSec(1, 100, 0)).toBe(0);
    expect(computeSixteenthSwingOffsetSec(3, 100, 0)).toBe(0);

    const eOff = computeSixteenthSwingOffsetSec(1, 100, 0.2);
    const aOff = computeSixteenthSwingOffsetSec(3, 100, 0.2);
    expect(eOff).toBeGreaterThan(0);
    expect(aOff).toBeCloseTo(eOff, 6);
  });

  it('clamps counterweight position and BPM and formats MM:SS', () => {
    expect(computeWeightPosition(20)).toBeCloseTo(0.18, 5);
    expect(computeWeightPosition(300)).toBeCloseTo(0.76, 5);
    expect(computeWeightPosition(120)).toBeGreaterThan(computeWeightPosition(70));

    expect(clampBpm(10)).toBe(40);
    expect(clampBpm(260)).toBe(220);
    expect(clampBpm(95.6)).toBe(96);

    expect(formatTimeMMSS(600)).toBe('10:00');
    expect(formatTimeMMSS(125)).toBe('2:05');
    expect(formatTimeMMSS(-5)).toBe('0:00');
  });
});
