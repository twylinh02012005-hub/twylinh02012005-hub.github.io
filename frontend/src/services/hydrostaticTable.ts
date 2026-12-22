/**
 * Dữ liệu bảng giá trị thủy tĩnh từ file "BẢNG THUỶ TĨNH.xlsx" — sheet "Bảng giá trị thủy tĩnh".
 * Bảng liệt kê các đại lượng thủy tĩnh theo mớn nước (đN), kèm form nội suy giá trị
 * tại mớn nước nhập vào (dMd).
 */

export interface HydrostaticRow {
  /** ĐN — mớn nước (m) */
  draft: number;
  /** dM — mỚn giữa tàu (m) */
  draftMid: number;
  /** Awp — diện tích mặt đường nước (m²) */
  waterplaneArea: number;
  /** LCF giữa tàu (m) */
  lcf: number;
  /** V — thể tích chiếm nước (m³) */
  volume: number;
  /** D — lượng chiếm nước (tấn) */
  displacement: number;
  /** LCB giữa tàu (m) */
  lcb: number;
  /** KB — tâm nổi (m) */
  kb: number;
  /** MTC (tấn·m) */
  mtc: number;
  /** TPC (tấn/cm) */
  tpc: number;
  /** BMt — bán kính ổn định ngang (m) */
  bmt: number;
  /** BML — bán kính ổn định dọc (m) */
  bml: number;
  /** GMt (m) */
  gmt: number;
  /** GML (m) */
  gml: number;
  /** KMt (m) */
  kmt: number;
  /** KML (m) */
  kml: number;
}

export const HYDROSTATIC_UNITS: Record<keyof HydrostaticRow, string> = {
  draft: 'm',
  draftMid: 'm',
  waterplaneArea: 'm²',
  lcf: 'm',
  volume: 'm³',
  displacement: 't',
  lcb: 'm',
  kb: 'm',
  mtc: 'tấn·m',
  tpc: 'tấn/cm',
  bmt: 'm',
  bml: 'm',
  gmt: 'm',
  gml: 'm',
  kmt: 'm',
  kml: 'm',
};

export const HYDROSTATIC_TABLE: HydrostaticRow[] = [
  { draft: 0, draftMid: 0, waterplaneArea: 2.5, lcf: -0.802, volume: 0, displacement: 0, lcb: -0.831, kb: -0.006, mtc: 0, tpc: 0.025625, bmt: 21.353, bml: 33.642, gmt: 21.347, gml: 33.636, kmt: 21.347, kml: 33.636 },
  { draft: 1, draftMid: 0.21, waterplaneArea: 19.2, lcf: -0.04, volume: 1.7892857142857141, displacement: 2.236607142857143, lcb: -0.158, kb: 0.123, mtc: 0.056, tpc: 0.1968, bmt: 5.053, bml: 21.89, gmt: 5.176, gml: 22.013, kmt: 5.176, kml: 22.013 },
  { draft: 2, draftMid: 0.42, waterplaneArea: 25.8, lcf: -0.13, volume: 6.610714285714286, displacement: 8.263392857142858, lcb: -0.087, kb: 0.244, mtc: 0.102, tpc: 0.26445, bmt: 2.654, bml: 14.937, gmt: 2.898, gml: 15.181, kmt: 2.898, kml: 15.181 },
  { draft: 3, draftMid: 0.63, waterplaneArea: 27.59, lcf: -0.261, volume: 12.87, displacement: 16.0875, lcb: -0.127, kb: 0.363, mtc: 0.15, tpc: 0.2827975, bmt: 1.812, bml: 12.553, gmt: 2.175, gml: 12.917, kmt: 2.175, kml: 12.917 },
  { draft: 4, draftMid: 0.84, waterplaneArea: 33.12, lcf: -0.429, volume: 18.835714285714285, displacement: 23.544642857142858, lcb: -0.198, kb: 0.484, mtc: 0.202, tpc: 0.33948, bmt: 1.403, bml: 11.235, gmt: 1.887, gml: 11.719, kmt: 1.887, kml: 11.719 },
  { draft: 5, draftMid: 1.05, waterplaneArea: 36.6, lcf: -0.602, volume: 26.305714285714284, displacement: 32.88214285714285, lcb: -0.282, kb: 0.606, mtc: 0.264, tpc: 0.37515, bmt: 1.17, bml: 10.679, gmt: 1.776, gml: 11.285, kmt: 1.776, kml: 11.285 },
  { draft: 6, draftMid: 1.26, waterplaneArea: 38.09, lcf: -0.779, volume: 34.308214285714286, displacement: 42.88526785714286, lcb: -0.375, kb: 0.729, mtc: 0.34, tpc: 0.3904225, bmt: 1.016, bml: 10.525, gmt: 1.745, gml: 11.254, kmt: 1.745, kml: 11.254 },
  { draft: 7, draftMid: 1.47, waterplaneArea: 44.37, lcf: -0.844, volume: 43.143214285714286, displacement: 53.92901785714286, lcb: -0.465, kb: 0.854, mtc: 0.406, tpc: 0.4547925, bmt: 0.894, bml: 9.962, gmt: 1.748, gml: 10.816, kmt: 1.748, kml: 10.816 },
];

/**
 * Dữ liệu bảng thứ cấp (rows 53–62 trong Excel): ĐN, DT(m²), Hệ số, Thể tích, LCN, D.
 * Dùng cho nội suy bổ sung tại các mớn nước cụ thể.
 */
export interface HydroSecondaryRow {
  draft: number;
  area: number;      // DT (m²)
  coeff: number;     // Hệ số
  volume: number;    // Thể tích (m³)
  lcn: number;       // LCN
  displacement: number; // D (Tấn)
}

export const HYDROSTATIC_SECONDARY_TABLE: HydroSecondaryRow[] = [
  { draft: 0, area: 0.001, coeff: 0.5, volume: 0, lcn: 0, displacement: 0 },
  { draft: 1, area: 0.011, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 2, area: 0.013, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 3, area: 0.014, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 4, area: 0.017, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 5, area: 0.01803141726457256, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 6, area: 0.019, coeff: 1, volume: 0, lcn: 0, displacement: 0 },
  { draft: 7, area: 0.022, coeff: 0.5, volume: 0, lcn: 0, displacement: 0 },
];

/**
 * Kết quả nội suy giá trị thủy tĩnh tại một mớn nước dMd.
 * Gồm D, LCF, TPC, MTC và MTC max/min (±50 cm quanh dMd).
 */
export interface HydroInterpolation {
  draftMid: number;      // dMd đầu vào
  displacement: number;  // D
  lcf: number;           // LCF
  tpc: number;           // TPC
  mtc: number;           // MTC
  mtcMax: number;        // MTC tại dMd + 0.5 m
  mtcMin: number;        // MTC tại dMd - 0.5 m
}

/**
 * Nội suy tuyến tính giá trị từ bảng thủy tĩnh tại một mớn nước cho trước.
 * Tìm hai dòng ke draft nhất và nội suy theo draftMid (dM).
 */
export function interpolateHydrostatic(draftMid: number): HydroInterpolation | null {
  const table = HYDROSTATIC_TABLE;
  if (table.length < 2) return null;

  // Tìm đoạn brackets theo draftMid (dM)
  let lower = table[0];
  let upper = table[table.length - 1];
  for (let i = 0; i < table.length - 1; i += 1) {
    if (table[i].draftMid <= draftMid && table[i + 1].draftMid >= draftMid) {
      lower = table[i];
      upper = table[i + 1];
      break;
    }
  }

  const span = upper.draftMid - lower.draftMid;
  const t = span > 1e-9 ? Math.min(Math.max((draftMid - lower.draftMid) / span, 0), 1) : 0;

  const lerp = (a: number, b: number) => a + (b - a) * t;

  const displacement = lerp(lower.displacement, upper.displacement);
  const lcf = lerp(lower.lcf, upper.lcf);
  const tpc = lerp(lower.tpc, upper.tpc);
  const mtc = lerp(lower.mtc, upper.mtc);

  // MTC max/min tại dMd ± 0.5 m (theo Excel: dMd+50cm, dMd-50cm)
  const mtcMaxRow = interpolateHydrostatic(draftMid + 0.5);
  const mtcMinRow = interpolateHydrostatic(draftMid - 0.5);

  return {
    draftMid,
    displacement,
    lcf,
    tpc,
    mtc,
    mtcMax: mtcMaxRow ? mtcMaxRow.mtc : mtc,
    mtcMin: mtcMinRow ? mtcMinRow.mtc : mtc,
  };
}

/** Tìm hàng bảng gần nhất với một giá trị draft cho hiển thị đánh dấu. */
export function findNearestHydrostaticRow(draft: number): HydrostaticRow | null {
  if (HYDROSTATIC_TABLE.length === 0) return null;
  return HYDROSTATIC_TABLE.reduce((best, row) =>
    Math.abs(row.draft - draft) < Math.abs(best.draft - draft) ? row : best,
  );
}
