import type { HydrostaticRow, OpsResult } from '../types/ship';
import { FEEDER_BEAM, FEEDER_LPP } from './shipConstants';

/** Kết quả tra bảng thủy tĩnh tại một mớn nước, kèm MTC ở mớn ±50 cm. */
export interface HydroInterpolation extends HydrostaticRow {
  mtcMax: number;
  mtcMin: number;
}

/** Nội suy tuyến tính một dòng; ngoài phạm vi bảng thì giữ dòng đầu hoặc cuối. */
function interpolateRow(rows: HydrostaticRow[], draft: number): HydrostaticRow {
  const last = rows[rows.length - 1];
  if (draft <= rows[0].draft) return rows[0];
  if (draft >= last.draft) return last;
  const i = rows.findIndex((row) => row.draft > draft);
  const a = rows[i - 1];
  const b = rows[i];
  const t = (draft - a.draft) / (b.draft - a.draft);
  const keys = Object.keys(a) as (keyof HydrostaticRow)[];
  return Object.fromEntries(keys.map((key) => [key, a[key] + (b[key] - a[key]) * t])) as unknown as HydrostaticRow;
}

/** Tra bảng thủy tĩnh của tàu đang mô phỏng tại mớn `draft`. */
export function interpolateHydrostatic(rows: HydrostaticRow[], draft: number): HydroInterpolation | null {
  if (rows.length < 2) return null;
  return {
    ...interpolateRow(rows, draft),
    mtcMax: interpolateRow(rows, draft + 0.5).mtc,
    mtcMin: interpolateRow(rows, draft - 0.5).mtc,
  };
}

/** Dòng thủy tĩnh của trạng thái tải đang có trên tàu, lấy thẳng từ kết quả tính nên trùng với bảng thông số. */
export function currentHydrostaticRow(ops: OpsResult): HydrostaticRow {
  return {
    draft: ops.draftMid,
    volume: ops.volume,
    displacement: ops.displacement,
    waterplaneArea: ops.waterplaneArea,
    kb: ops.kb,
    bmt: ops.bmt,
    bml: ops.bml,
    kmt: ops.kmt,
    kml: ops.kml,
    lcb: ops.lcbFromAP - FEEDER_LPP / 2,
    lcf: ops.lcfFromAP - FEEDER_LPP / 2,
    tpc: ops.tpc,
    mtc: ops.mctc,
    cb: ops.cb,
    cwp: ops.waterplaneArea / (FEEDER_LPP * FEEDER_BEAM),
  };
}
