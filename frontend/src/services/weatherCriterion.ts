import { firstRoot, maxOf, simpson, type GzCurve } from './gzCurve';
import { FEEDER_BEAM, FEEDER_LPP } from './shipConstants';
import type { OpsResult, WeatherResult } from '../types/ship';

/**
 * TIÊU CHUẨN ỔN ĐỊNH THỜI TIẾT
 * QCVN 21:2025/BGTVT, Mục II, Phần 10, Chương 2, 2.1 (Tập 6, tr. 64–67).
 * Ký hiệu trong chương trình: φ₀ = θ_w1, φ₁ = θ_1r, φ₂ = θ_w2, φf = θ_f, φc = θ_c.
 * L_wl lấy bằng L_pp vì mô hình không có chiều dài đường nước riêng.
 */

const G = 9.81;

export const WEATHER_STANDARD = 'QCVN 21:2025/BGTVT';

export const WEATHER = {
  /** Áp suất gió p_v (Pa), vùng hoạt động không hạn chế (Bảng 10/2.1.4-1). */
  pressure: 504,
  /** Tổng diện tích vây giảm lắc A_k (m²). */
  bilgeKeelArea: 32,
  /** Góc vào nước φf (°): lỗ thông gió hầm hàng không kín thời tiết. */
  floodAngle: 50,
};

type Rows = ReadonlyArray<readonly [number, number]>;

/** Tra bảng, nội suy tuyến tính (2.1.5-5). Ngoài bảng thì giữ trị ở hai đầu. */
export function tableValue(rows: Rows, x: number): number {
  if (x <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i += 1) {
    const [x1, y1] = rows[i - 1];
    const [x2, y2] = rows[i];
    if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return rows[rows.length - 1][1];
}

/** Bảng 10/2.1.5-1(1): hệ số X₁ theo B/d. */
export const X1_TABLE: Rows = [
  [2.4, 1.0], [2.5, 0.98], [2.6, 0.96], [2.7, 0.95], [2.8, 0.93], [2.9, 0.91],
  [3.0, 0.9], [3.1, 0.88], [3.2, 0.86], [3.3, 0.84], [3.4, 0.82], [3.5, 0.8],
];
/** Bảng 10/2.1.5-1(2): hệ số X₂ theo C_b. */
export const X2_TABLE: Rows = [
  [0.45, 0.75], [0.5, 0.82], [0.55, 0.89], [0.6, 0.95], [0.65, 0.97], [0.7, 1.0],
];
/** Bảng 10/2.1.5-1(3): hệ số S theo chu kỳ lắc T (s), vùng không hạn chế. */
export const S_TABLE: Rows = [
  [6, 0.1], [7, 0.098], [8, 0.093], [10, 0.079], [12, 0.065], [14, 0.053], [16, 0.044], [18, 0.038], [20, 0.035],
];
/** Bảng 10/2.1.5-2: hệ số k theo A_k·100/(L_wl·B). */
export const K_TABLE: Rows = [
  [0, 1.0], [1.0, 0.98], [1.5, 0.95], [2.0, 0.88], [2.5, 0.79], [3.0, 0.74], [3.5, 0.72], [4.0, 0.7],
];

export function weatherCriterion(curve: GzCurve, ops: OpsResult): WeatherResult {
  const d = ops.draftMid;

  // 2.1.4: cánh tay đòn gió. Tâm phần ngâm nước lấy xấp xỉ nửa mớn.
  const leverZ = ops.windCentroid - d / 2;
  const lw1 = (WEATHER.pressure * ops.windArea * leverZ) / (1000 * G * ops.displacement);
  const lw2 = 1.5 * lw1;

  // 2.1.2-2: giao điểm đầu tiên của l_w1 với đồ thị ổn định. Tại 0° GZ ≤ 0 < l_w1, nên tìm từ 0° chỉ gặp
  // nhánh đi lên; GM âm thì không có, thay vì nhận nhầm nhánh đi xuống ở góc âm.
  const phi0 = firstRoot((a) => curve.gz(a) - lw1, 0, curve.maxAngle);

  // 2.1.5: góc lắc.
  const bOverD = FEEDER_BEAM / d;
  const X1 = tableValue(X1_TABLE, bOverD);
  const X2 = tableValue(X2_TABLE, ops.cb);
  const akRatio = (WEATHER.bilgeKeelArea * 100) / (FEEDER_LPP * FEEDER_BEAM);
  const k = tableValue(K_TABLE, akRatio);
  const OG = ops.kgCorr - d;
  const r = Math.min(1, 0.73 + (0.6 * OG) / d);
  const s = tableValue(S_TABLE, ops.rollPeriod);
  const phi1Exact = 109 * k * X1 * X2 * Math.sqrt(Math.max(r * s, 0));
  const phi1 = Math.round(phi1Exact);

  // 2.1.2-4: diện tích a và b giữa đồ thị ổn định và l_w2.
  const from = Number.isFinite(phi0) ? phi0 : 0;
  const phiC1 = firstRoot((a) => curve.gz(a) - lw2, from, curve.maxAngle);
  const crossed = Number.isFinite(phiC1);
  const peak = maxOf(curve.gz, 0, curve.maxAngle).angle;
  const phiC2 = firstRoot((a) => curve.gz(a) - lw2, Math.max(peak, crossed ? phiC1 : 0), curve.maxAngle);
  const phiF = WEATHER.floodAngle;
  const phi2 = Math.min(50, phiF, Number.isFinite(phiC2) ? phiC2 : 90);
  const areaA = crossed ? simpson((a) => lw2 - curve.gz(a), from - phi1, phiC1) : Number.POSITIVE_INFINITY;
  const areaB = crossed ? simpson((a) => curve.gz(a) - lw2, phiC1, phi2) : 0;

  // 2.1.3: giới hạn góc nghiêng tĩnh.
  const phi0Limit = Math.min(16, 0.8 * ops.deckEdgeAngle);
  const phi0Pass = Number.isFinite(phi0) && phi0 <= phi0Limit;

  return {
    lw1, lw2, phi0, phi1, phi1Exact, phi2, phiC1, phiC2, phiF, areaA, areaB,
    pass: phi0Pass && areaB >= areaA,
    phi0Limit, phi0Pass,
    windPressure: WEATHER.pressure, windArea: ops.windArea, leverZ,
    X1, X2, k, r, s, OG,
    rollPeriod: ops.rollPeriod, bOverD, cb: ops.cb, akRatio,
  };
}
