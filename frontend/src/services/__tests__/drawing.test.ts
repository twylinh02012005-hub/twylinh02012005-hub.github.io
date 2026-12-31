import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { clearYard } from '../../viewer/camera';
import { buildDisplayHull, buildFeederHull } from '../containerShip';
import { feederDeckY } from '../deckHeight';
import { whenUpright } from '../impactEstimate';
import { momentTable, withEmptyBays } from '../momentTable';
import { buildScenario } from '../scenarios';
import { TANKS } from '../tanks';
import { tankCode, tankPlace } from '../tankLayout';
import { evaluate } from './helpers';

describe('vỏ tàu', () => {
  /** Cạnh hở: cạnh chỉ thuộc một tam giác, so theo tọa độ vì các đỉnh được nhân đôi để tô màu. */
  const openEdges = (hull: ReturnType<typeof buildFeederHull>) => {
    const position = hull.geometry.getAttribute('position');
    const index = hull.geometry.getIndex()!;
    const key = (v: number) => [position.getX(v), position.getY(v), position.getZ(v)].map((n) => n.toFixed(3)).join();
    const count = new Map<string, number>();
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => key(index.getX(i + k)));
      for (const edge of [[a, b], [b, c], [c, a]]) if (edge[0] !== edge[1]) { const id = edge.sort().join('|'); count.set(id, (count.get(id) ?? 0) + 1); }
    }
    return [...count].filter(([, n]) => n === 1).map(([id]) => id);
  };
  it.each([['tính toán', buildFeederHull], ['hiển thị', buildDisplayHull]] as const)('vỏ %s không hở ở sống mũi', (_name, build) => {
    const bow = openEdges(build()).filter((id) => id.split('|').every((p) => Number(p.split(',')[2]) > 69));
    expect(bow).toEqual([]);
  });
  it('cao độ boong dùng chung khớp với vỏ', () => {
    const { deckYAt } = buildFeederHull();
    for (const z of [-60, 0, 41.4, 60]) expect(feederDeckY(z)).toBe(deckYAt(z));
  });
});

describe('camera khi có cầu cảng', () => {
  const rig = (x: number, y: number, z: number, inspection = true) => {
    const camera = new PerspectiveCamera();
    camera.position.set(x, y, z);
    return { camera, inspection, controls: { target: new Vector3(0, 10, 0) } } as unknown as Parameters<typeof clearYard>[0];
  };
  it('đứng sau bãi hàng thì nâng lên, giữ nguyên khoảng cách và hướng nhìn', () => {
    const view = rig(180, 10, 0);
    clearYard(view);
    const offset = view.camera.position.clone().sub(new Vector3(0, 10, 0));
    expect(offset.length()).toBeCloseTo(180, 6);
    expect(Math.atan2(offset.y, offset.x) * 180 / Math.PI).toBeCloseTo(28, 6);
    const after = view.camera.position.clone();
    clearYard(view);
    expect(view.camera.position.distanceTo(after)).toBeLessThan(1e-9);
  });
  it.each([['phía mạn phải', rig(-180, 10, 0)], ['đã đủ cao', rig(100, 120, 0)], ['góc tự do', rig(180, 10, 0, false)]])('%s thì không đổi', (_name, view) => {
    const before = view.camera.position.clone();
    clearYard(view);
    expect(view.camera.position.equals(before)).toBe(true);
  });
});

describe('bản vẽ két', () => {
  it('két nào cũng có chỗ vẽ và ký hiệu riêng', () => {
    expect(new Set(TANKS.map((t) => tankCode(t.id))).size).toBe(TANKS.length);
    for (const tank of TANKS) for (const extent of Object.values(tankPlace(tank))) if (extent) expect(extent.to, tank.id).toBeGreaterThan(extent.from);
  });
  it('ở mặt bằng, két phòng máy không vẽ chồng lên nhau', () => {
    const machinery = TANKS.filter((t) => { const { x, y } = tankPlace(t); return y && x.from >= 5 && x.to <= 24.4; }).map((t) => [t.id, tankPlace(t)] as const);
    expect(machinery.length).toBeGreaterThan(8);
    for (const [a, p] of machinery) for (const [b, q] of machinery) if (a < b) {
      const apart = p.x.to <= q.x.from || q.x.to <= p.x.from || p.y!.to <= q.y!.from || q.y!.to <= p.y!.from;
      expect(apart, `${a} chồng ${b}`).toBe(true);
    }
  });
});

describe('bảng mômen', () => {
  it('tổng chia lượng chiếm nước ra đúng KG, LCG, TCG', () => {
    const { ops } = evaluate(buildScenario('good'));
    const { rows, total } = momentTable(ops.items);
    expect(total.w).toBeCloseTo(ops.displacement, 6);
    expect(total.z / total.w).toBeCloseTo(ops.kg, 9);
    expect(total.x / total.w).toBeCloseTo(ops.lcgFromAP, 9);
    expect(total.y / total.w).toBeCloseTo(ops.tcg, 9);
    for (const key of ['w', 'x', 'y', 'z'] as const) expect(rows.reduce((s, r) => s + r[key], 0)).toBeCloseTo(total[key], 5);
  });
  it('GM không dương thì góc nghiêng và chu kỳ lắc không xác định', () => {
    expect(whenUpright({ gm: -0.2 }, 3)).toBeNaN();
    expect(whenUpright({ gm: 0.8 }, 3)).toBe(3);
  });
});

describe('bảng trọng lượng trong lúc cẩu chạy', () => {
  it('các dòng giữ nguyên từ container đầu tới container cuối, tổng không đổi', () => {
    const setup = buildScenario('good');
    const run = setup.containers;
    const rowsAt = (n: number) => {
      const { items } = evaluate({ ...setup, containers: run.slice(0, n) }).ops;
      const rows = withEmptyBays(items, run);
      expect(rows.reduce((sum, r) => sum + r.weight, 0)).toBeCloseTo(items.reduce((sum, r) => sum + r.weight, 0), 6);
      return rows.map((r) => r.label);
    };
    const all = rowsAt(run.length);
    expect(all).toEqual(evaluate(setup).ops.items.map((item) => item.label));
    for (const n of [0, 1, 40, 350]) expect(rowsAt(n)).toEqual(all);
  });
  it('bảng mômen luôn đủ năm nhóm', () => {
    expect(momentTable(evaluate(buildScenario('ballast')).ops.items).rows).toHaveLength(5);
  });
});
