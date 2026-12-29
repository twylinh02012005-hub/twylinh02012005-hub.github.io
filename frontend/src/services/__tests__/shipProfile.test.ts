import { describe, expect, it } from 'vitest';
import { profileCells, workingBays } from '../shipProfile';
import { buildScenario } from '../scenarios';

const cargo = buildScenario('good').containers;
const slots = (list: typeof cargo) => list.reduce((n, c) => n + (c.feet === 20 ? 1 : 2), 0);

describe('hình tàu nhìn ngang', () => {
  it('hiện đủ hàng hầm và boong, đã xếp và chờ cẩu, theo từng container', () => {
    for (const done of [0, 1, 200, cargo.length]) {
      const cells = profileCells(cargo.slice(0, done), cargo.slice(done), 'port');
      expect(cells.reduce((n, c) => n + c.loaded, 0)).toBe(slots(cargo.slice(0, done)));
      expect(cells.reduce((n, c) => n + c.waiting, 0)).toBe(slots(cargo.slice(done)));
      expect(new Set(cells.map((c) => `${c.x.toFixed(1)}|${c.y.toFixed(1)}`)).size).toBe(cells.length);
      for (const c of cells) {
        expect(c.x).toBeGreaterThan(0);
        expect(c.x).toBeLessThan(240);
        expect(c.y).toBeGreaterThan(17); // dưới mũi tên chỉ bay
        expect(c.loaded).toBeLessThanOrEqual(c.room);
      }
    }
  });

  it('chỉ bay cẩu đang làm, và thôi chỉ khi xong', () => {
    const lift = { done: cargo.slice(0, 3), queue: cargo.slice(3), epoch: 0, total: cargo.length, paused: false, kind: 'load' as const };
    expect(workingBays({ containers: cargo.slice(0, 3), lift }).sort()).toEqual([...new Set(cargo.slice(0, 3).map((c) => c.bay))].sort());
    expect(workingBays({ containers: cargo, lift: null })).toEqual([]);
  });
});
