import { describe, expect, it } from 'vitest';
import type { GzCurve } from '../gzCurve';
import { computeLoadingStability, LIGHTSHIP } from '../loadingStability';
import { buildScenario, SCENARIOS } from '../scenarios';
import { FEEDER_BEAM, FEEDER_LPP } from '../shipConstants';
import type { CargoContainer } from '../stowage';
import { K_TABLE, S_TABLE, tableValue, weatherCriterion, X1_TABLE, X2_TABLE } from '../weatherCriterion';
import { shipWindage, windProfile } from '../windage';
import type { OpsResult } from '../../types/ship';
import { evaluate, table } from './helpers';

/** QCVN 21:2025/BGTVT, Mục II, Phần 10, 2.1 (Tiêu chuẩn ổn định thời tiết) và 1.4.6 (mặt hứng gió). */
const DEG = Math.PI / 180;
/** Đường GZ hình sin: GZ = peak·sin(2φ), đủ đơn giản để tính diện tích bằng tay. */
const sine = (peak: number, maxAngle = 80): GzCurve => {
  const gz = (a: number) => peak * Math.sin(2 * a * DEG);
  return { kgf: 0, tcg: 0, kn: gz, gz, gzUpright: gz, maxAngle };
};
const ops = (over: Partial<OpsResult> = {}) => ({
  draftMid: 8, displacement: 20_000, windArea: 1500, windCentroid: 16, cb: 0.6,
  kgCorr: 10, rollPeriod: 14, deckEdgeAngle: 25, ...over,
}) as OpsResult;

describe('bảng hệ số', () => {
  it.each([
    ['X₁ (Bảng 10/2.1.5-1(1))', X1_TABLE, [[2, 1], [2.4, 1], [2.55, 0.97], [2.8, 0.93], [3.5, 0.8], [9, 0.8]]],
    ['X₂ (Bảng 10/2.1.5-1(2))', X2_TABLE, [[0.3, 0.75], [0.45, 0.75], [0.525, 0.855], [0.6, 0.95], [0.7, 1], [0.9, 1]]],
    ['S (Bảng 10/2.1.5-1(3))', S_TABLE, [[3, 0.1], [6, 0.1], [7, 0.098], [8, 0.093], [10, 0.079], [12, 0.065], [13, 0.059], [16, 0.044], [20, 0.035], [40, 0.035]]],
    ['k (Bảng 10/2.1.5-2)', K_TABLE, [[0, 1], [1, 0.98], [1.25, 0.965], [2, 0.88], [2.5, 0.79], [3, 0.74], [3.5, 0.72], [4, 0.7], [8, 0.7]]],
  ] as const)('%s', (_name, rows, points) => {
    for (const [x, y] of points) expect(tableValue(rows, x), String(x)).toBeCloseTo(y, 9);
  });
});

describe('cánh tay đòn gió và góc lắc', () => {
  it('l_w1 = p·A·z/(1000·g·Δ), l_w2 = 1,5·l_w1', () => {
    const w = weatherCriterion(sine(1), ops());
    expect(w.lw1).toBeCloseTo((504 * 1500 * (16 - 4)) / (1000 * 9.81 * 20_000), 12);
    expect(w.lw2).toBeCloseTo(1.5 * w.lw1, 12);
  });

  it('θ₁ᵣ = 109·k·X₁·X₂·√(r·S), k lấy đúng bảng, làm tròn đến độ', () => {
    const w = weatherCriterion(sine(1), ops());
    const k = tableValue(K_TABLE, (32 * 100) / (FEEDER_LPP * FEEDER_BEAM));
    // B/d = 25/8 = 3,125 → X₁ = 0,875; C_b = 0,6 → X₂ = 0,95; r = 0,73 + 0,6·2/8 = 0,88; T = 14 s → S = 0,053.
    const exact = 109 * k * 0.875 * 0.95 * Math.sqrt(0.88 * 0.053);
    expect(w.k).toBe(k);
    expect(w.phi1Exact).toBeCloseTo(exact, 9);
    expect(w.phi1).toBe(Math.round(exact));
  });

  it('k không đổi theo lượng hàng trên boong', () => {
    const ks = SCENARIOS.map((s) => evaluate(buildScenario(s.id)).weather.k);
    expect(new Set(ks).size).toBe(1);
    expect(ks[0]).toBeCloseTo(0.9817142857142857, 12);
  });

  it('r không lấy lớn hơn 1', () => {
    expect(weatherCriterion(sine(1), ops({ kgCorr: 10 })).r).toBeCloseTo(0.88, 12);
    expect(weatherCriterion(sine(1), ops({ kgCorr: 20 })).r).toBe(1);
  });
});

describe('so sánh diện tích a và b', () => {
  it('khớp tích phân tính tay trên đường GZ hình sin', () => {
    const w = weatherCriterion(sine(1), ops());
    // GZ = sin2φ cắt l tại φ = ½·arcsin(l); giao thứ hai ở 90° − φ, xa hơn 50° nên θ_w2 = 50°.
    const phi0 = Math.asin(w.lw1) / 2;
    const c1 = Math.asin(w.lw2) / 2;
    const start = phi0 - w.phi1 * DEG;
    const end = 50 * DEG;
    const integral = (from: number, to: number) => (Math.cos(2 * from) - Math.cos(2 * to)) / 2;
    expect(w.phi0).toBeCloseTo(phi0 / DEG, 4);
    expect(w.phi2).toBe(50);
    expect(w.areaA).toBeCloseTo(w.lw2 * (c1 - start) - integral(start, c1), 5);
    expect(w.areaB).toBeCloseTo(integral(c1, end) - w.lw2 * (end - c1), 5);
    expect(w.pass).toBe(true);
  });

  it('góc nghiêng tĩnh vượt min(16°; 0,8·góc mép boong) thì không đạt dù b ≥ a', () => {
    const wide = weatherCriterion(sine(1), ops({ deckEdgeAngle: 25 }));
    const low = weatherCriterion(sine(1), ops({ deckEdgeAngle: 1 }));
    expect(wide.phi0Limit).toBe(16);
    expect(low.phi0Limit).toBeCloseTo(0.8, 12);
    expect(low.areaB).toBeGreaterThan(low.areaA);
    expect([low.phi0Pass, low.pass]).toEqual([false, false]);
  });

  it('GM âm: không nhận giao điểm đi xuống ở góc âm làm góc nghiêng tĩnh', () => {
    // GZ dương ở góc âm, âm ở góc dương: đường l_w1 chỉ cắt ở nhánh đi xuống.
    const w = weatherCriterion(sine(-0.2), ops());
    expect(w.phi0).toBeNaN();
    expect([w.phi0Pass, w.pass]).toEqual([false, false]);
  });

  it.each(SCENARIOS.map((s) => [s.id]))('%s: kết luận khớp với loại kịch bản', (id) => {
    const { ops: o, weather } = evaluate(buildScenario(id));
    expect(weather.pass).toBe(o.gm > 0);
    if (Number.isFinite(weather.phi0)) expect(weather.phi0).toBeGreaterThanOrEqual(0);
  });
});

describe('mặt hứng gió', () => {
  const deckY = () => 14;
  const box = (id: number, bay: number, tier = 0): CargoContainer =>
    ({ id, bay, row: 4, tier, zone: 'deck', port: 'danang', feet: 40, weight: 10, shade: 0 });
  const cargo = (containers: CargoContainer[]) =>
    windProfile(containers, deckY, 6, 4).items.find((i) => i.kind === 'deckCargo')?.area ?? 0;
  const tier = 2.62;

  it('khe giữa hai bay cạnh nhau tính như thành liên tục', () => {
    expect(cargo([box(1, 2)])).toBeCloseTo(12.2 * tier, 6);
    expect(cargo([box(1, 2), box(2, 3)])).toBeCloseTo((12.2 + 13.4) * tier, 6);
    // Khác chiều cao: khe chỉ kín tới chồng thấp hơn.
    expect(cargo([box(1, 2), box(2, 2, 1), box(3, 3)])).toBeCloseTo((12.2 * 3 + 1.2) * tier, 6);
    // Cách một bay trống thì không nối.
    expect(cargo([box(1, 2), box(2, 4)])).toBeCloseTo(2 * 12.2 * tier, 6);
  });

  it('vật nhỏ: +5% diện tích, +10% mômen tĩnh của thân tàu và thượng tầng ở mớn nhỏ nhất, không đổi theo tải', () => {
    const at = (draft: number, containers: CargoContainer[]) => windProfile(containers, deckY, draft, 4).items.find((i) => i.kind === 'small')!;
    const ship = shipWindage(deckY, 4);
    const small = at(6, []);
    expect(small.area).toBeCloseTo(0.05 * ship.area, 9);
    expect(small.area * small.centroid).toBeCloseTo(0.1 * ship.area * ship.centroid, 6);
    expect(at(9, [box(1, 2), box(2, 3)])).toEqual(small);
  });

  it('mớn nhỏ nhất là mớn tàu không, nên mọi trạng thái tải có cùng phần vật nhỏ', () => {
    const areas = ['ballast', 'good', 'deadweight'].map((id) => {
      const { containers, ballastFill, tankFills, density } = buildScenario(id as 'good');
      return computeLoadingStability(table, containers, deckY, tankFills ?? ballastFill, density)!.windItems.find((i) => i.kind === 'small')!.area;
    });
    expect(new Set(areas).size).toBe(1);
    expect(LIGHTSHIP.weight).toBeLessThan(evaluate(buildScenario('ballast')).ops.displacement);
  });

  it('đổi nhãn hiển thị không đổi kết quả', () => {
    const { ops: o, weather } = evaluate(buildScenario('good'));
    const renamed = { ...o, windItems: o.windItems.map((item, i) => ({ ...item, label: `mục ${i}` })) };
    expect(weatherCriterion(sine(1), renamed)).toEqual(weatherCriterion(sine(1), o));
    expect(weather.windArea).toBeCloseTo(o.windItems.reduce((s, i) => s + i.area, 0), 9);
  });
});
