import { describe, expect, it } from 'vitest';
import { cranePace, cycleItems, MAX_PACE } from '../cranePace';
import { ResolutionGovernor } from '../resolutionGovernor';
import type { CargoContainer } from '../stowage';

const box = (id: number, bay: number, zone: CargoContainer['zone'] = 'hold') => ({ id, bay, zone, row: 0, tier: id, port: 'danang', weight: 10, shade: 0 }) as CargoContainer;

describe('nhịp cẩu', () => {
  it('không vượt mức mắt nhìn mượt, phần dư chuyển thành số container mỗi lượt', () => {
    expect(cranePace(1, false)).toEqual({ pace: 1, perCycle: 1 });
    expect(cranePace(1, true)).toEqual({ pace: 3, perCycle: 1 });
    for (const rate of [4, 16]) for (const bulk of [false, true]) {
      const { pace, perCycle } = cranePace(rate, bulk);
      expect(pace).toBeLessThanOrEqual(MAX_PACE);
      const wanted = rate * (bulk ? 3 : 1);
      expect(Math.abs(pace * perCycle - wanted) / wanted).toBeLessThan(0.15);
    }
  });

  it('một lượt chỉ gồm hàng cùng bay, cùng vùng, đúng thứ tự hàng đợi', () => {
    const queue = [box(1, 2), box(2, 5), box(3, 2), box(4, 2, 'deck'), box(5, 2), box(6, 2)];
    expect(cycleItems(queue, queue[0], 3).map((c) => c.id)).toEqual([1, 3, 5]);
    expect(cycleItems(queue, queue[1], 3).map((c) => c.id)).toEqual([2]);
    expect(cycleItems(queue, box(9, 2), 3)).toEqual([]);
  });
});

describe('tự chỉnh độ phân giải', () => {
  /** Chạy với nhịp khung hình do máy vẽ được ở từng độ phân giải. */
  const play = (governor: ResolutionGovernor, frame: (scale: number, i: number) => number, count = 1500) => {
    for (let i = 0; i < count; i += 1) governor.sample(frame(governor.scale, i));
    return governor.scale;
  };

  it('máy đủ nhanh, thỉnh thoảng khựng vì việc khác: giữ nét nhất', () => {
    expect(play(new ResolutionGovernor(), (_, i) => (i % 5 === 0 ? 33.3 : 16.7))).toBe(1);
  });

  it('máy yếu: hạ vừa đủ để đều 60 khung/giây rồi giữ nguyên', () => {
    const governor = new ResolutionGovernor();
    const frame = (scale: number, i: number) => (scale > 0.8 ? [16.7, 33.3][i % 2] : 16.7);
    const scale = play(governor, frame);
    expect(scale).toBeLessThan(0.8);
    expect(scale).toBeGreaterThan(0.6);
    expect(play(governor, frame)).toBe(scale);
  });

  it('hạ độ phân giải không giúp gì thì trả lại hình nét và thôi thử', () => {
    const governor = new ResolutionGovernor();
    expect(play(governor, () => 33.3)).toBe(1);
    expect(governor.sample(33.3)).toBe(false);
    governor.reset();
    expect(play(governor, () => 33.3, 90)).toBeLessThan(1);
  });
});
