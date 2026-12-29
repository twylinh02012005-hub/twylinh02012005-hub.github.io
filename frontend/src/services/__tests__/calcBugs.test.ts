import { describe, expect, it } from 'vitest';
import { validateBayPlan } from '../bayValidation';
import { buildSectionTable, evaluateHydrostatics, type SectionTable } from '../hydrostatics';
import { diffContainers, floatingPose } from '../loadingDossier';
import { computeLoadingStability } from '../loadingStability';
import { buildScenario } from '../scenarios';
import type { CargoContainer } from '../stowage';
import { adjustBallast, ballastFills, ballastFraction, tankConditions } from '../tanks';
import { evaluate, table } from './helpers';

const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'hold', port: 'danang', feet: 40, weight: 20, shade: 0, ...over });
const flat = () => 14;
const codes = (containers: CargoContainer[]) => validateBayPlan(containers).map((i) => i.code);

describe('góc nghiêng khi GM nhỏ', () => {
  // Tìm chiều cao hàng để GM rơi vào khoảng 0–0,05 m, nơi trước đây dùng công thức khác.
  const at = (raise: number) => {
    const { containers } = buildScenario('good');
    const lopsided = [...containers, box(9001, { row: 9, zone: 'deck', weight: 30 })];
    return computeLoadingStability(table, lopsided, () => 14 + raise, 0.3, 1.025)!;
  };
  const near = (target: number) => {
    let [lo, hi] = [0, 60];
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (at(mid).gm > target) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2);
  };

  it.each([0.2, 0.06, 0.04, 0.01])('GM ≈ %f m: tanφ = TCG/GM', (target) => {
    const ops = near(target);
    expect(ops.gm).toBeCloseTo(target, 3);
    expect(ops.tanHeel).toBeCloseTo(ops.tcg / ops.gm, 6);
  });

  it('GM càng nhỏ thì góc nghiêng càng lớn', () => {
    const angles = [0.2, 0.1, 0.06, 0.04, 0.02, 0.01].map((gm) => Math.abs(near(gm).heelDeg));
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
  });

  it('hình vẽ không lật quá 45° dù góc tính được lớn hơn', () => {
    const pose = floatingPose({ draftStern: 8, draftBow: 8, tanTrim: 0, tanHeel: 40 }, 0);
    expect(Math.abs(pose.heelRad)).toBeCloseTo(Math.PI / 4, 9);
  });
});

describe('tàu quá tải', () => {
  const good = buildScenario('good');
  it('Δ vượt sức nổi của vỏ thì không còn nổi, kể cả khi không chúi', () => {
    const heavy = good.containers.map((c) => ({ ...c, weight: 200 }));
    const { ops, level } = evaluate({ ...good, containers: heavy });
    expect(ops.afloat).toBe(false);
    expect(level('sunk')).toBe('fail');
  });
  it('mục "chìm" không phụ thuộc độ chúi', () => {
    // Hàng đặt đúng tâm nổi: hai mớn đều dưới chiều cao mạn vì mớn bị chặn.
    const heavy = [box(1, { bay: 3, weight: 60_000 }), box(2, { bay: 2, weight: 5_000 })];
    const { ops, level } = evaluate({ containers: heavy, ballastFill: 0, density: 1.025 });
    expect(ops.afloat).toBe(false);
    expect(level('sunk')).toBe('fail');
  });
  it('tàu chở bình thường thì nổi', () => {
    expect(evaluate(good).ops.afloat).toBe(true);
  });
});

describe('bảng thủy tĩnh', () => {
  const section = (y: number) => ({ y, area: 100, cu: 0, cv: 0, iu: 1, iv: 1 });
  const barge: SectionTable = { sections: [0.5, 1.5, 2.5].map(section), band: 1, keel: 0, deck: 3, lengthAxis: 'z', centerV: 0 };
  it.each([0.2, 0.5, 1, 1.3, 2.9])('hộp chìm %f m có KB = T/2, kể cả lát ngập một phần', (draft) => {
    expect(evaluateHydrostatics(barge, draft, 0)!.kb).toBeCloseTo(draft / 2, 9);
  });
  it('đám mây điểm phẳng trả bảng rỗng, không văng lỗi', () => {
    const result = buildSectionTable(new Float32Array([0, 1, 0, 1, 1, 0, 0, 1, 5]), { slices: 16 });
    expect(result.sections).toEqual([]);
    expect(evaluateHydrostatics(result, 2, 0)).toBeNull();
  });
});

describe('két', () => {
  it('két không có hình học không được cộng vào tải ở cao độ 0', () => {
    expect(tankConditions({ bilge: 1, db1: 1 }).map((t) => t.id)).not.toContain('bilge');
    const { containers, density } = buildScenario('good');
    const plain = computeLoadingStability(table, containers, flat, { db1: 1 }, density)!;
    const extra = computeLoadingStability(table, containers, flat, { db1: 1, bilge: 1, sewage: 1 }, density)!;
    expect(extra.displacement).toBe(plain.displacement);
  });
  it.each([0, 0.2, 0.9, 1])('thiếu két trong danh sách thì coi là rỗng, kéo tới %f', (target) => {
    const next = adjustBallast({ db1: 1 }, target);
    expect(Object.values(next).every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
    expect(ballastFraction(next)).toBeCloseTo(target, 9);
  });
  it('kéo từ rỗng tới đầy rồi về rỗng', () => {
    const full = adjustBallast(ballastFills(0), 1);
    expect(ballastFraction(full)).toBeCloseTo(1, 9);
    expect(ballastFraction(adjustBallast(full, 0))).toBeCloseTo(0, 9);
  });
});

describe('kiểm sơ đồ xếp hàng', () => {
  it('hai container 40 ft trùng ô', () => {
    expect(codes([box(1), box(2)])).toEqual(['overlap']);
  });
  it('hai container 20 ft trùng nửa bay; khác nửa bay thì được', () => {
    const half = (id: number, side: 'bow' | 'stern') => box(id, { feet: 20, half: side });
    expect(codes([half(1, 'bow'), half(2, 'bow')])).toEqual(['overlap']);
    expect(codes([half(1, 'bow'), half(2, 'stern')])).toEqual([]);
  });
  it('dữ liệu cũ không ghi chiều dài được coi là 40 ft', () => {
    const old = { feet: undefined };
    expect(codes([box(1, old), box(2, { ...old, tier: 1 })])).toEqual([]);
    expect(codes([box(1), box(2, { ...old, tier: 1 })])).toEqual([]);
  });
});

it('chuyển 20 ft từ nửa mũi sang nửa lái cùng ô vẫn là di chuyển', () => {
  const before = [box(1, { feet: 20, half: 'bow' })];
  const after = [box(1, { feet: 20, half: 'stern' })];
  const { shifted, loaded, discharged } = diffContainers(before, after, flat);
  expect([shifted.count, loaded.count, discharged.count]).toEqual([1, 0, 0]);
  expect(shifted.dx).toBeLessThan(0);
});
