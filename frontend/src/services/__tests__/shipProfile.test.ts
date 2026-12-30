import { describe, expect, it } from 'vitest';
import { profilePoints } from '../shipDrawing';
import { profileCells, profileX, profileY, PROFILE_HULL, workingBays } from '../shipProfile';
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

/** Các điểm trên đường SVG gồm M, L, Q, C. */
function trace(d: string): [number, number][] {
  const out: [number, number][] = [];
  for (const [, command, numbers] of d.matchAll(/([MLQC])([^MLQCZ]+)/g)) {
    const values = numbers.trim().split(/\s+/).map(Number);
    const points = [...(command === 'M' ? [] : [out[out.length - 1]]), ...Array.from({ length: values.length / 2 }, (_, i): [number, number] => [values[2 * i], values[2 * i + 1]])];
    for (let i = 0; i <= 40; i += 1) {
      let level = points;
      while (level.length > 1) level = level.slice(1).map((p, k) => [0, 1].map((axis) => level[k][axis] + (p[axis] - level[k][axis]) * (i / 40)) as [number, number]);
      out.push(level[0]);
    }
  }
  return [...out, out[0]];
}

it('hình nhỏ có cùng dáng vỏ với bản bố trí chung', () => {
  const line = trace(PROFILE_HULL);
  const gap = ([x, y]: [number, number]) => Math.min(...line.slice(1).map(([x1, y1], i) => {
    const [x0, y0] = line[i];
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
  }));
  // Lệch dưới một đơn vị vẽ thì mắt không phân biệt được ở cỡ hình này.
  expect(Math.max(...profilePoints().map(([z, height]) => gap([profileX(z), profileY(height)])))).toBeLessThan(1);
});
