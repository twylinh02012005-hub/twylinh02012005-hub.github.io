import type { ImpactResult } from '../types/ship';
import { isUnstable } from './loadingStability';
import { FEEDER_LPP as L } from './shipConstants';

const DEG = Math.PI / 180;

/** Góc nghiêng và chu kỳ lắc không xác định khi GM ≤ 0: trả NaN để giao diện ghi "—". */
export const whenUpright = (state: { gm: number }, value: number): number => (isUnstable(state.gm) ? Number.NaN : value);

/** Kết quả tính gần đúng theo các công thức "xếp/dỡ/di chuyển vật nhỏ" dựa trên trạng thái trước. */
export function approximateImpact(impact: ImpactResult) {
  const { base: b, after: a, loaded, discharged, shifted } = impact;
  const wl = loaded.weight;
  const wd = discharged.weight;
  const ws = shifted.weight;
  const dW = wl - wd;
  const disp = b.displacement + dW;
  const sink = dW / (100 * b.tpc);
  const kg = (b.displacement * b.kg + wl * loaded.vcg - wd * discharged.vcg + ws * shifted.dz) / disp;
  const lcf = b.lcfFromAP;
  const trimMoment = wl * (lcf - loaded.lcgFromAP) - wd * (lcf - discharged.lcgFromAP) - ws * shifted.dx;
  const dTrim = trimMoment / (100 * b.mctc);
  const dTA = sink + (dTrim * lcf) / L;
  const dTF = sink - (dTrim * (L - lcf)) / L;
  const gm = a.kmt - kg - a.fsc;
  const tcg = (b.displacement * b.tcg + wl * loaded.tcg - wd * discharged.tcg + ws * shifted.dy) / disp;
  const heel = gm > 0 ? Math.atan(tcg / gm) / DEG : Number.NaN;
  return { wl, wd, ws, dW, disp, sink, kg, lcf, trimMoment, dTrim, dTA, dTF, gm, tcg, heel };
}
