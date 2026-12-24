import { FEEDER_BEAM, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from './shipConstants';
import { evaluateHydrostatics, type SectionTable } from './hydrostatics';
import { LIGHTSHIP } from './loadingStability';
import { areaBelow, type StationPolygons } from './stabilityCurves';
import { cargoZ, CONT_40, LPP, type CargoContainer } from './stowage';
import { TANK_GEOMETRY, tankConditions, type TankLoading } from './tanks';
import type { StrengthLimits, StrengthResult } from '../types/ship';

/**
 * SỨC BỀN DỌC TRÊN NƯỚC LẶNG
 * ==========================
 * Tải trọng q(x) = w(x) − b(x), tích phân từ lái về mũi:
 *   F(x) = ∫q dx ;  M(x) = ∫F dx.   M > 0: vồng (hogging), M < 0: võng (sagging) — dấu theo IACS UR S11.
 * Mớn và độ chúi được giải để Σw = Σb và Σw·x = Σb·x, nên F và M về 0 ở đầu mũi.
 */

const G = 9.81;

/** Hệ số phân bố M theo chiều dài (UR S11, hình 2): 0 → 1 tại 0,4L → 1 đến 0,65L → 0. */
export function distributionFactor(ratio: number): number {
  if (ratio <= 0 || ratio >= 1) return 0;
  if (ratio < 0.4) return ratio / 0.4;
  return ratio <= 0.65 ? 1 : (1 - ratio) / 0.35;
}

/**
 * Giới hạn mômen nước lặng tham chiếu ở giữa tàu, thép thường (k = 1):
 *   M_cho phép = 175·W_min − M_sóng
 *   W_min = C·L²·B·(Cb + 0,7) cm³ (UR S7) ; M_sóng: +190·C·L²·B·Cb, −110·C·L²·B·(Cb + 0,7) ×10⁻³ kN·m (UR S11).
 * UR S11 chỉ quy định vùng 0,4L giữa tàu. Đường bao ở hai đầu tàu lấy theo hệ số phân bố mômen
 * sóng là giả thiết của mô hình, không phải giới hạn trong Loading Manual.
 */
export function referenceLimits(table: SectionTable): StrengthLimits | null {
  const hydro = evaluateHydrostatics(table, FEEDER_DESIGN_DRAFT, 0);
  if (!hydro) return null;
  const cb = Math.max(0.6, hydro.volume / (FEEDER_LPP * FEEDER_BEAM * FEEDER_DESIGN_DRAFT));
  const c = 10.75 - ((300 - FEEDER_LPP) / 100) ** 1.5;
  const base = c * FEEDER_LPP ** 2 * FEEDER_BEAM;
  const sectionModulus = base * (cb + 0.7);
  const capacity = (175 * sectionModulus) / 1000; // kN·m
  const waveHog = (190 * base * cb) / 1000;
  const waveSag = (110 * base * (cb + 0.7)) / 1000;
  return { cb, sectionModulus, hog: (capacity - waveHog) / G, sag: (capacity - waveSag) / G };
}

export function computeStrength(
  stations: StationPolygons,
  limits: StrengthLimits | null,
  containers: CargoContainer[],
  tanks: TankLoading,
  density: number,
): StrengthResult | null {
  const { polygons, du, start } = stations;
  const n = polygons.length;
  /** Hoành độ từ AP: mép lái của đoạn đầu và tâm từng đoạn. */
  const x0 = start + LPP / 2;
  const x = polygons.map((_, i) => x0 + (i + 0.5) * du);
  const length = n * du;

  // Tàu không: phân bố tuyến tính theo chiều dài, giữ đúng trọng lượng và LCG.
  const middle = x0 + length / 2;
  const slope = (12 * (LIGHTSHIP.lcgFromAP - middle)) / length ** 2;
  const slopeFix = 1 / (1 - 1 / n ** 2); // bù sai số rời rạc của mômen bậc hai
  const weight = x.map((xi) => (LIGHTSHIP.weight / n) * (1 + slope * slopeFix * (xi - middle)));

  // Tải rải đều trên chiều dài thật; mỗi đoạn nhận phần chiều dài chồng lên nó.
  // Chia cho hai đoạn kề theo tâm phần chồng để giữ đúng mômen dọc.
  const spread = (w: number, center: number, len: number) => {
    const a = center - len / 2;
    const b = center + len / 2;
    for (let i = Math.max(0, Math.floor((a - x0) / du)); i < n && x0 + i * du < b; i += 1) {
      const lo = Math.max(a, x0 + i * du);
      const hi = Math.min(b, x0 + (i + 1) * du);
      if (hi <= lo) continue;
      const part = (w * (hi - lo)) / len;
      const offset = ((lo + hi) / 2 - x[i]) / du;
      const j = Math.min(n - 1, Math.max(0, i + Math.sign(offset)));
      weight[i] += part * (1 - Math.abs(offset));
      weight[j] += part * Math.abs(offset);
    }
  };
  for (const c of containers) spread(c.weight, cargoZ(c) + LPP / 2, c.feet === 20 ? CONT_40.l / 2 : CONT_40.l);
  for (const tank of tankConditions(tanks)) {
    const geo = TANK_GEOMETRY[tank.id];
    if (geo && tank.weight > 0) spread(tank.weight, geo.lcgFromAP, geo.length);
  }

  const total = weight.reduce((s, w) => s + w, 0);
  const totalMoment = weight.reduce((s, w, i) => s + w * x[i], 0);
  const buoyancyAt = (draft: number, trim: number) => polygons.map((polygon, i) =>
    areaBelow(polygon, draft + trim * (x[i] - LPP / 2)) * du * density);
  const residual = (draft: number, trim: number) => {
    const b = buoyancyAt(draft, trim);
    return [b.reduce((s, v) => s + v, 0) - total, b.reduce((s, v, i) => s + v * x[i], 0) - totalMoment] as const;
  };

  let draft = 6;
  let trim = 0;
  let balanced = false;
  for (let iter = 0; iter < 30; iter += 1) {
    const [f, m] = residual(draft, trim);
    if (Math.abs(f) < 1e-3 && Math.abs(m) < 0.1) { balanced = true; break; }
    const dT = 1e-3;
    const dS = dT / (LPP / 2);
    const [f1, m1] = residual(draft + dT, trim);
    const [f2, m2] = residual(draft, trim + dS);
    const a = (f1 - f) / dT;
    const b = (f2 - f) / dS;
    const c = (m1 - m) / dT;
    const d = (m2 - m) / dS;
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-9) break;
    draft -= (f * d - m * b) / det;
    trim -= (a * m - c * f) / det;
  }
  if (!balanced) return null;

  const buoyancy = buoyancyAt(draft, trim);
  // Giá trị tại các mép đoạn, từ lái (0) đến mũi (n).
  const position = Array.from({ length: n + 1 }, (_, i) => x0 + i * du);
  const shear = [0];
  const moment = [0];
  for (let i = 0; i < n; i += 1) {
    shear.push(shear[i] + weight[i] - buoyancy[i]);
    moment.push(moment[i] + ((shear[i] + shear[i + 1]) / 2) * du);
  }

  const limitAt = (xi: number, hogging: boolean) =>
    limits ? (hogging ? limits.hog : limits.sag) * distributionFactor(xi / LPP) : Number.NaN;
  const argMax = (values: number[]) => values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
  const peakIndex = argMax(moment.map(Math.abs));
  const shearIndex = argMax(shear.map(Math.abs));
  // Gần AP/FP đường bao tiến về 0 còn mômen do phần nhô ra ngoài Lpp thì không, nên tỷ lệ ở đó không có nghĩa.
  const usage = position.map((xi, i) => xi < 0.1 * LPP || xi > 0.9 * LPP || !limits
    ? 0 : Math.abs(moment[i]) / limitAt(xi, moment[i] >= 0));
  const governing = argMax(usage);

  return {
    position,
    centers: x,
    weight: weight.map((w) => w / du),
    buoyancy: buoyancy.map((b) => b / du),
    shear,
    moment,
    limitHog: limits ? position.map((xi) => limitAt(xi, true)) : [],
    limitSag: limits ? position.map((xi) => -limitAt(xi, false)) : [],
    totalWeight: total,
    maxShear: { value: shear[shearIndex], x: position[shearIndex] },
    maxMoment: { value: moment[peakIndex], x: position[peakIndex] },
    governing: limits ? {
      value: moment[governing],
      x: position[governing],
      limit: limitAt(position[governing], moment[governing] >= 0),
      usage: usage[governing],
    } : null,
    limits,
  };
}
