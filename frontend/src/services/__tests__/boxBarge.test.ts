import { describe, expect, it } from 'vitest';
import { buildSectionTable, evaluateHydrostatics } from '../hydrostatics';
import { draftForVolume } from '../loadingStability';
import { buildStationPolygons, computeKnCurve } from '../stabilityCurves';

/** Sà lan hộp: mọi trị thủy tĩnh đều có lời giải đúng để đối chiếu. */
const L = 100, B = 20, D = 10, T = 4, KG = 3;
const DEG = Math.PI / 180;

const points: number[] = [];
for (let z = -L / 2; z <= L / 2; z += 1) {
  for (let i = 0; i <= 200; i += 1) for (const x of [-B / 2, B / 2]) points.push(x, (i * D) / 200, z);
}
const positions = new Float32Array(points);
const table = buildSectionTable(positions, { slices: 64 });
const KB = T / 2;
const BM = B ** 2 / (12 * T);

describe('sà lan hộp so với lời giải giải tích', () => {
  const h = evaluateHydrostatics(table, T, KG, 1.025)!;

  it('thể tích, lượng chiếm nước, TPC', () => {
    expect(h.volume).toBeCloseTo(L * B * T, 2);
    expect(h.displacement).toBeCloseTo(L * B * T * 1.025, 2);
    expect(h.waterplaneArea).toBeCloseTo(L * B, 3);
    expect(h.tpc).toBeCloseTo((L * B * 1.025) / 100, 4);
  });

  it('KB = T/2, BM = B²/12T, BM dọc = L²/12T, GM = KB + BM − KG', () => {
    expect(h.kb).toBeCloseTo(KB, 4);
    expect(h.bmt).toBeCloseTo(BM, 3);
    expect(h.bml).toBeCloseTo(L ** 2 / (12 * T), 2);
    expect(h.gm).toBeCloseTo(KB + BM - KG, 3);
    expect(h.lcb).toBeCloseTo(0, 6);
  });

  it('KB đúng ở mọi mớn, kể cả khi lát trên cùng chỉ ngập một phần', () => {
    for (let d = 0.05; d < D; d += 0.07) expect(evaluateHydrostatics(table, d, 0)!.kb).toBeCloseTo(d / 2, 4);
  });

  it('từ thể tích tìm lại đúng mớn', () => {
    for (const d of [0.5, 2.3, T, 7.77]) expect(draftForVolume(table, L * B * d)).toBeCloseTo(d, 4);
  });

  it('KN theo công thức mạn thẳng đứng tới khi đáy ló khỏi nước (21,8°)', () => {
    const stations = buildStationPolygons(positions, 48)!;
    for (const p of computeKnCurve(stations, L * B * T, KG, [0, 5, 10, 15, 20])) {
      const phi = p.angle * DEG;
      const kn = Math.sin(phi) * (KB + BM + (BM * Math.tan(phi) ** 2) / 2);
      expect([p.angle, p.kn]).toEqual([p.angle, expect.closeTo(kn, 2)]);
      expect(p.gz).toBeCloseTo(kn - KG * Math.sin(phi), 2);
    }
  });
});
