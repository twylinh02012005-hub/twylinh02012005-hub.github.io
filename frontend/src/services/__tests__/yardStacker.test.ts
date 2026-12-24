import { expect, it } from 'vitest';
import { STACKER_AISLE_Z, STACKER_CYCLE, STACKER_ROW_Z, STACKER_SLOTS, stackerState } from '../yardStacker';

it('xe nâng container gắp rồi đặt đúng chồng, không để container nhảy hay treo mãi', () => {
  const step = 0.05;
  let previous = stackerState(0);
  let held = 0;
  const placed = [0, 0];
  for (let t = step; t <= STACKER_CYCLE * 2; t += step) {
    const state = stackerState(t);
    // Không bao giờ hai container cùng một chồng, và nhiều nhất một container trên xe.
    expect(new Set(state.at).size).toBe(2);
    state.cargo.forEach((item, i) => {
      const before = previous.cargo[i];
      expect(Math.hypot(item.x - before.x, item.y - before.y, item.z - before.z)).toBeLessThan(0.7);
      if (state.at[i] >= 0) {
        expect([item.x, item.z]).toEqual([STACKER_SLOTS[state.at[i]], STACKER_ROW_Z]);
        if (previous.at[i] < 0) placed[i] += 1;
      }
      // Bốn góc container đang chở thấp phải nằm trong lối ngang và không chạm hai cột đèn.
      if (state.at[i] >= 0 || state.lift > 1.4) return;
      for (const lampX of [69, 117]) {
        const [dx, dz] = [lampX - item.x, 87 - item.z];
        const along = Math.abs(dx * Math.cos(item.heading) - dz * Math.sin(item.heading));
        const across = Math.abs(dx * Math.sin(item.heading) + dz * Math.cos(item.heading));
        expect(along > 6.1 + 0.3 || across > 1.22 + 0.3).toBe(true);
      }
      for (const along of [-6.1, 6.1]) for (const across of [-1.22, 1.22]) {
        const z = item.z - Math.sin(item.heading) * along + Math.cos(item.heading) * across;
        expect(z).toBeLessThan(STACKER_ROW_Z - 1.22);
        expect(z).toBeGreaterThan(84);
      }
    });
    held = state.at.includes(-1) ? held + step : 0;
    expect(held).toBeLessThan(35);
    previous = state;
  }
  expect(placed).toEqual([6, 6]);
  expect(stackerState(0).z).toBe(STACKER_AISLE_Z);
});
