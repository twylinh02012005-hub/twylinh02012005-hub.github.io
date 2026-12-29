import { BoxGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { ImpactResult } from '../../types/ship';
import { hullClearance } from '../clearance';
import { approximateImpact } from '../impactEstimate';
import { diffContainers } from '../loadingDossier';
import { computeLoadingStability } from '../loadingStability';
import { BRIDGE, FEEDER_LOA } from '../shipConstants';
import { ROW_PITCH, TIER_PITCH, type CargoContainer } from '../stowage';
import { blindDistance } from '../visibility';
import { table } from './helpers';

const DEG = Math.PI / 180;
const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', feet: 40, weight: 20, shade: 0, ...over });
const flat = () => 14;

describe('so hàng trước và sau thao tác', () => {
  it('xếp thêm, dỡ và giữ nguyên', () => {
    const d = diffContainers([box(1), box(2, { tier: 1 })], [box(1), box(3, { tier: 1, weight: 12 })], flat);
    expect([d.loaded.count, d.loaded.weight, d.discharged.count, d.discharged.weight, d.shifted.count]).toEqual([1, 12, 1, 20, 0]);
  });
  it('di chuyển: độ dời trung bình theo khối lượng', () => {
    const before = [box(1, { weight: 10 }), box(2, { row: 5, weight: 30 })];
    const after = [{ ...before[0], tier: 1 }, { ...before[1], row: 6 }];
    const { shifted } = diffContainers(before, after, flat);
    expect([shifted.count, shifted.weight]).toEqual([2, 40]);
    expect(shifted.dz).toBeCloseTo((10 * TIER_PITCH) / 40, 9);
    expect(Math.abs(shifted.dy)).toBeCloseTo((30 * ROW_PITCH) / 40, 9);
    expect(shifted.dx).toBeCloseTo(0, 12);
  });
  it('cùng số hiệu nhưng đổi khối lượng hoặc cảng là dỡ rồi xếp lại', () => {
    for (const over of [{ weight: 25 }, { port: 'haiphong' as const }]) {
      const d = diffContainers([box(1)], [box(1, over)], flat);
      expect([d.loaded.count, d.discharged.count, d.shifted.count]).toEqual([1, 1, 0]);
    }
  });
});

describe('ước tính nhanh ảnh hưởng của thao tác', () => {
  const impact = (before: CargoContainer[], after: CargoContainer[]): ImpactResult => {
    const ops = (c: CargoContainer[]) => computeLoadingStability(table, c, flat, 0.4, 1.025)!;
    const base = ops(before);
    return { opId: 1, label: '', kind: 'load', ...diffContainers(before, after, flat), before: base, base, after: ops(after) };
  };
  it('xếp một container: sát với kết quả tính lại cả tàu', () => {
    const result = impact([box(1)], [box(1), box(2, { bay: 5, row: 7 })]);
    const [quick, exact, base] = [approximateImpact(result), result.after, result.base];
    expect(quick.disp).toBeCloseTo(exact.displacement, 6);
    expect(quick.kg).toBeCloseTo(exact.kg, 6);
    expect(quick.tcg).toBeCloseTo(exact.tcg, 6);
    expect(quick.gm).toBeCloseTo(exact.gm, 6);
    expect(quick.heel).toBeCloseTo(exact.heelDeg, 6);
    expect(base.draftStern + quick.dTA).toBeCloseTo(exact.draftStern, 2);
    expect(base.draftBow + quick.dTF).toBeCloseTo(exact.draftBow, 2);
  });
  it('GM dương dù rất nhỏ: góc nghiêng đúng bằng arctan(TCG/GM); GM âm: không xác định', () => {
    const result = impact([], [box(1, { row: 7 })]);
    const withGm = (gm: number) => {
      const kmt = approximateImpact(result).kg + result.after.fsc + gm;
      return approximateImpact({ ...result, after: { ...result.after, gm, kmt } });
    };
    const small = withGm(0.02);
    expect(small.heel).toBeCloseTo(Math.atan(small.tcg / 0.02) / DEG, 4);
    expect(withGm(-0.02).heel).toBeNaN();
  });
});

describe('khoảng nước dưới ki', () => {
  // Hộp dài 100 m, rộng 20 m, cao 10 m, đáy ở cao độ 0.
  const hull = new BoxGeometry(20, 10, 100).translate(0, 5, 0);
  it('tàu thẳng, chìm 4 m, đáy sâu 9 m thì còn 5 m', () => expect(hullClearance(hull, -4, 0, 0, -9)).toBeCloseTo(5, 6));
  it('nghiêng hoặc chúi về bên nào thì góc thấp nhất cũng ăn bớt như nhau', () => {
    for (const s of [1, -1]) {
      expect(hullClearance(hull, -4, 0, s * 10 * DEG, -9)).toBeCloseTo(5 - 10 * Math.sin(10 * DEG), 5);
      expect(hullClearance(hull, -4, s * DEG, 0, -9)).toBeCloseTo(5 - 50 * Math.sin(DEG), 5);
    }
  });
  it('chạm đáy thì ra số âm', () => expect(hullClearance(hull, -10, 0, 0, -9)).toBeCloseTo(-1, 6));
});

describe('vùng khuất trước mũi', () => {
  const even = { draftMid: 8, tanTrim: 0, lcfFromAP: 70 };
  const reach = FEEDER_LOA / 2 - BRIDGE.eyeZ;
  it('không hàng, không chúi: tam giác đồng dạng qua mép boong mũi', () => {
    expect(blindDistance([], even, flat)).toBeCloseTo((reach * (14 - 8)) / BRIDGE.eyeAboveDeck, 9);
  });
  it('hàng trong hầm không che; hàng boong càng cao càng che', () => {
    const at = (tier: number) => blindDistance([box(1, { bay: 7, tier })], even, flat);
    expect(blindDistance([box(1, { bay: 7, zone: 'hold', tier: 4 })], even, flat)).toBe(blindDistance([], even, flat));
    expect(at(1)).toBeGreaterThan(at(0));
    expect(at(2)).toBeGreaterThan(at(1));
  });
  it('vật cản cao bằng hoặc hơn tầm mắt thì không thấy mặt biển', () => {
    expect(blindDistance([box(1, { bay: 7, tier: 4 })], even, flat)).toBe(Number.POSITIVE_INFINITY);
  });
  it('chúi lái làm vùng khuất dài ra, chúi mũi làm ngắn lại', () => {
    const trim = (metres: number) => blindDistance([], { ...even, tanTrim: metres / 140 }, flat);
    expect(trim(-2)).toBeGreaterThan(trim(0));
    expect(trim(2)).toBeLessThan(trim(0));
  });
  it('20 ft ở nửa mũi che nhiều hơn 20 ft ở nửa lái', () => {
    const half = (side: 'bow' | 'stern') => blindDistance([box(1, { bay: 7, tier: 2, feet: 20, half: side })], even, flat);
    expect(half('bow')).toBeGreaterThan(half('stern'));
  });
});
