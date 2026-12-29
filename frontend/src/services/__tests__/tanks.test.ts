import { describe, expect, it } from 'vitest';
import {
  adjustBallast, BALLAST_SEQUENCE, ballastFills, ballastFraction, completeFills, isSlack, soundingTable,
  TANK_GEOMETRY, tankCondition, TANKS, totalCapacity, volumeAtSounding,
} from '../tanks';

const tank = (id: string) => TANKS.find((t) => t.id === id)!;
const ballast = TANKS.filter((t) => t.group === 'Nước dằn');
const steps = Array.from({ length: 21 }, (_, i) => i / 20);

describe('một két', () => {
  it('khối lượng, trọng tâm và mômen mặt thoáng tính tay (két đáy 1, đầy một nửa)', () => {
    const c = tankCondition(tank('db1'), 0.5);
    expect([c.volume, c.weight]).toEqual([410, 410 * 1.025]);
    expect(c.vcg).toBeCloseTo(0.45, 12);
    // Sống giữa chia đôi: i = l·b³/(12·2²).
    expect(c.inertia).toBeCloseTo((26.4 * 17.3 ** 3) / 48, 9);
    expect(c.fsm).toBeCloseTo(c.inertia * 1.025, 9);
  });
  it('mặt thoáng chỉ có khi mức đầy trên 2% và dưới 98%', () => {
    expect([0, 0.02, 0.021, 0.979, 0.98, 1].map(isSlack)).toEqual([false, false, true, true, false, false]);
    for (const f of [0, 1]) expect(tankCondition(tank('db1'), f).fsm).toBe(0);
  });
  it('mức ngoài 0–1 được đưa về giới hạn', () => {
    expect(tankCondition(tank('db1'), 1.4).fill).toBe(1);
    expect(tankCondition(tank('db1'), -0.2).weight).toBe(0);
  });
  it('bảng đo két tăng dần từ 0 tới đúng dung tích', () => {
    for (const t of TANKS) {
      const volumes = soundingTable(t).map((r) => r.volume);
      expect([t.id, volumes[0], volumes.at(-1)]).toEqual([t.id, 0, expect.closeTo(t.capacity, 9)]);
      volumes.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(volumes[i]));
      expect(volumeAtSounding(t, t.soundingFull * 2)).toBeCloseTo(t.capacity, 9);
    }
  });
});

describe('phân bổ nước dằn', () => {
  it('mọi két dằn có hình học và nằm đúng một lần trong thứ tự bơm', () => {
    expect(BALLAST_SEQUENCE.flat().sort()).toEqual(ballast.map((t) => t.id).sort());
    expect(ballast.filter((t) => !TANK_GEOMETRY[t.id])).toEqual([]);
  });
  it('tổng đúng bằng mức yêu cầu, tàu không nghiêng, chỉ một nhóm két lưng chừng', () => {
    for (const f of steps) {
      const fills = ballastFills(f);
      expect(ballastFraction(fills)).toBeCloseTo(f, 12);
      const conditions = ballast.map((t) => tankCondition(t, fills[t.id]));
      expect(conditions.reduce((s, c) => s + c.weight * c.tcg, 0)).toBeCloseTo(0, 6);
      const slack = BALLAST_SEQUENCE.filter((group) => group.some((id) => isSlack(fills[id])));
      expect(slack.length).toBeLessThanOrEqual(1);
    }
  });
  it('kéo thanh tổng tới đâu ra đúng tới đó, mức từng két luôn trong 0–1', () => {
    const start = { ...ballastFills(0), aftpeak: 0.9, db2: 0.3, 'sb-p1': 1, 'sb-s1': 1 };
    for (const f of steps) {
      const next = adjustBallast(start, f);
      expect(ballastFraction(next)).toBeCloseTo(f, 12);
      for (const t of ballast) expect(next[t.id]).toSatisfy((v: number) => v >= 0 && v <= 1);
    }
    expect(adjustBallast(start, ballastFraction(start))).toEqual(start);
  });
  it('bù két thiếu và chặn mức vượt khoảng', () => {
    const fills = completeFills({ db1: 1.5, db2: -1, 'fo-p': 0.4 });
    expect([fills.db1, fills.db2, fills.db3, fills['fo-p']]).toEqual([1, 0, 0, 0.4]);
    expect(totalCapacity('Nước dằn')).toBe(ballast.reduce((s, t) => s + t.capacity, 0));
  });
});
