import { describe, expect, it } from 'vitest';
import { CRANE_SPEEDS, bulkSeconds, cargoPerSecond, cranePace, paceText } from '../cranePace';
import { gmTone, runMarks, stabilityTrack, stepsAroundLowest, toneSpans, trackSteps } from '../liftTimeline';
import type { CargoContainer } from '../stowage';

describe('các điểm tính GM', () => {
  it('có đầu và cuối, tăng dần, không trùng, không quá số cho phép', () => {
    for (const total of [1, 2, 50, 119, 120, 1098]) {
      const steps = trackSteps(total);
      expect([steps[0], steps.at(-1)]).toEqual([0, total]);
      expect(steps.length).toBeLessThanOrEqual(120);
      steps.slice(1).forEach((s, i) => expect(s).toBeGreaterThan(steps[i]));
    }
  });
  it('đáy nằm giữa hai điểm đã tính vẫn tìm ra', () => {
    const gm = (at: number) => 1 + Math.abs(at - 503) / 100;
    const points = trackSteps(1000).map((at) => ({ at, gm: gm(at) }));
    expect(points.some((p) => p.at === 503)).toBe(false);
    const more = stepsAroundLowest(points).map((at) => ({ at, gm: gm(at) }));
    expect(stabilityTrack([...points, ...more]).lowest).toEqual({ at: 503, gm: 1 });
  });
  it('đáy ở đầu hoặc cuối lượt cũng được', () => {
    expect(stabilityTrack([{ at: 0, gm: 1 }, { at: 9, gm: 2 }]).lowest.at).toBe(0);
    expect(stepsAroundLowest([{ at: 0, gm: 2 }, { at: 4, gm: 1 }])).toEqual([1, 2, 3]);
  });
});

it('màu theo GM: đủ, dưới 0,15 m, và mất ổn định', () => {
  expect([0.15, 0.1499, 0.0001, 0, -1].map(gmTone)).toEqual(['good', 'low', 'low', 'unstable', 'unstable']);
  const spans = toneSpans(stabilityTrack([{ at: 0, gm: 1 }, { at: 40, gm: 1 }, { at: 60, gm: 0.1 }, { at: 80, gm: 0.1 }, { at: 100, gm: 1 }]));
  expect(spans).toEqual([{ tone: 'good', from: 0, to: 0.5 }, { tone: 'low', from: 0.5, to: 0.9 }, { tone: 'good', from: 0.9, to: 1 }]);
});

it('vạch: chỗ bắt đầu lượt bay mới hoặc đổi vùng, không tính hai cẩu làm xen kẽ', () => {
  const at = (bay: number, zone: 'hold' | 'deck') => ({ bay, zone }) as CargoContainer;
  expect(runMarks([at(3, 'hold'), at(4, 'hold'), at(3, 'hold'), at(2, 'hold'), at(4, 'hold'), at(5, 'hold'), at(3, 'deck')])).toEqual([3, 6]);
  expect(runMarks([])).toEqual([]);
});

it('không tốc độ nào vượt quá nhịp mắt còn theo kịp từng container', () => {
  for (const speed of CRANE_SPEEDS) for (const bulk of [true, false]) expect(cranePace(speed, bulk)).toBeLessThanOrEqual(20);
  expect(Math.max(...CRANE_SPEEDS)).toBe(20);
});

it('thời gian ước tính tỷ lệ nghịch với tốc độ', () => {
  expect(bulkSeconds(1000, 1) / bulkSeconds(1000, 10)).toBeCloseTo(10, 9);
  expect(bulkSeconds(1000, 20) * cargoPerSecond(20, true)).toBeCloseTo(1000, 9);
  expect(paceText(bulkSeconds(706, 20))).toBe('3 phút');
});
