import { describe, expect, it } from 'vitest';
import { LEVEL, stepAttitude } from './attitude';

const target = { sinkY: -1.2, trimRad: 0.01, heelRad: -0.05 };

describe('tàu trượt tới tư thế mới', () => {
  it('lần đầu hoặc khi giảm chuyển động thì tới ngay', () => {
    expect(stepAttitude(null, target, 0.016)).toEqual(target);
    expect(stepAttitude(LEVEL, target, 0.016, true)).toEqual(target);
  });

  it('đi dần về đích, không vượt quá, rồi dừng hẳn', () => {
    let pose = LEVEL;
    let steps = 0;
    for (let next = stepAttitude(pose, target, 0.016); next !== pose; next = stepAttitude(pose, target, 0.016)) {
      expect(Math.abs(next.sinkY - target.sinkY)).toBeLessThanOrEqual(Math.abs(pose.sinkY - target.sinkY));
      expect(next.sinkY).toBeGreaterThanOrEqual(target.sinkY);
      pose = next;
      steps += 1;
      expect(steps).toBeLessThan(1000);
    }
    expect(pose).toEqual(target);
    expect(steps).toBeGreaterThan(10);
  });
});
