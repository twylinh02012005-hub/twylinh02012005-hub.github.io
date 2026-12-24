import { describe, expect, it } from 'vitest';
import { cargoGzCurve } from '../loadingStability';
import { currentHydrostaticRow, interpolateHydrostatic } from '../hydrostaticTable';
import { buildKnTable, KN_TABLE_ANGLES } from '../knTable';
import { buildScenario, SCENARIOS } from '../scenarios';
import { BERTH_DEPTH, FEEDER_BEAM, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP } from '../shipConstants';
import { shipParticulars } from '../shipParticulars';
import { computeKnCurve, hydrostaticRows } from '../stabilityCurves';
import { evaluate, stations, table } from './helpers';

const rowsAt = (kg: number, density: number) => hydrostaticRows(table, kg, FEEDER_LPP, FEEDER_BEAM, density);

describe('hồ sơ tàu khớp với tàu đang mô phỏng', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s: bảng thủy tĩnh trùng kết quả của trạng thái tải', (id) => {
    const { ops } = evaluate(buildScenario(id));
    const fromTable = interpolateHydrostatic(rowsAt(ops.kgCorr, ops.density), ops.draftMid)!;
    const current = currentHydrostaticRow(ops);
    for (const key of Object.keys(current) as (keyof typeof current)[]) {
      const gap = Math.abs(fromTable[key] - current[key]);
      expect(gap, key).toBeLessThan(Math.max(0.1, Math.abs(current[key]) * 0.01));
    }
  });

  it('tra ngoài phạm vi bảng thì giữ dòng đầu hoặc cuối', () => {
    const rows = rowsAt(8, 1.025);
    expect(interpolateHydrostatic(rows, 99)!.mtc).toBe(rows.at(-1)!.mtc);
    expect(interpolateHydrostatic(rows, 0)!.displacement).toBe(rows[0].displacement);
    expect(interpolateHydrostatic([], 5)).toBeNull();
  });

  it('bảng KN nội suy theo lượng chiếm nước khớp đường GZ của trạng thái tải', () => {
    const { ops } = evaluate(buildScenario('good'));
    const rows = buildKnTable(table, stations, ops.density);
    const i = rows.findIndex((row) => row.displacement > ops.displacement);
    const t = (ops.displacement - rows[i - 1].displacement) / (rows[i].displacement - rows[i - 1].displacement);
    const curve = cargoGzCurve(computeKnCurve(stations, ops.volume, ops.kgCorr), ops);
    KN_TABLE_ANGLES.forEach((angle, k) => {
      const kn = rows[i - 1].kn[k] + (rows[i].kn[k] - rows[i - 1].kn[k]) * t;
      expect(Math.abs(kn - curve.kn(angle)), `${angle}°`).toBeLessThan(0.05);
    });
  });

  it('thông số tàu lấy từ hằng số của mô hình', () => {
    const items = shipParticulars(rowsAt(8, 1.025)).flatMap((group) => group.items);
    const value = (label: string) => items.find((item) => item.label.startsWith(label))?.value;
    expect(value('Chiều dài toàn bộ')).toBe(FEEDER_LOA);
    expect(value('Chiều dài giữa')).toBe(FEEDER_LPP);
    const displacement = value('Lượng chiếm nước') as number;
    expect(displacement).toBeGreaterThan(25_000);
    // Đổi tỷ trọng nước tại cảng không làm đổi trọng tải thiết kế.
    const fresh = shipParticulars(rowsAt(8, 1)).flatMap((group) => group.items);
    expect(fresh.find((item) => item.label.startsWith('Lượng chiếm nước'))?.value).toBe(displacement);
    expect(BERTH_DEPTH).toBeGreaterThan(FEEDER_DESIGN_DRAFT);
  });
});
