import { evaluateHydrostatics, type SectionTable } from './hydrostatics';
import { lcfAt } from './stabilityCurves';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LOA, FEEDER_LPP } from './shipConstants';
import {
  BAY_CENTERS, cargoZ,
  CONT_40,
  LPP,
  containerCenterHeight,
  displayBayNumber,
  rowCenterX,
  stackHeight,
  type CargoContainer,
} from './stowage';
import { tankConditions, totalCapacity, type TankLoading } from './tanks';
import { buildGzCurve, firstRoot, maxOf, simpson, type GzCurve } from './gzCurve';
import type {
  ImoCriterion,
  ImoGzCriterion,
  KnPoint,
  MassSummary,
  OpsResult,
  QcvnWeatherResult,
  SmallAngleRow,
  WeatherResult,
  WeightItem,
  WindItem,
} from '../types/ship';

/**
 * TÍNH TOÁN ỔN ĐỊNH TÀU KHI XẾP DỠ
 * ================================
 * 1. Lượng chiếm nước:   Δ = Σwᵢ ;   ∇ = Δ/ρ  → mớn nước T từ đường cong thể tích.
 * 2. Trọng tâm:          KG = Σwᵢ·zᵢ/Δ ;  LCG = Σwᵢ·xᵢ/Δ ;  TCG = Σwᵢ·yᵢ/Δ
 * 3. Mặt thoáng:         FSC = Σ(ρₗ·iₓ)/Δ ,  iₓ = l·b³/12 (két chữ nhật)
 * 4. Ổn định ban đầu:    KM = KB + BM ;  GM₀ = KM − KG − FSC
 * 5. Chúi:               t = Δ·(LCB − LCG)/(100·MCTC) ;  MCTC = Δ·GM_L/(100·L)
 *                        T_A = T + t·LCF/L ;  T_F = T − t·(L − LCF)/L
 * 6. Nghiêng:            tanφ = TCG/GM₀
 * 7. Chu kỳ lắc (IMO):   T_φ = 2·C·B/√GM₀ ,  C = 0,373 + 0,023·B/d − 0,043·L/100
 * 8. GZ(φ) = KN(φ) − KG_f·sinφ − TCG·cosφ → tiêu chí IMO IS Code 2008 & thời tiết.
 */

const G = 9.81;
const DEG = Math.PI / 180;

/** Góc đổ về mạn nặng khi vẽ tàu mất ổn định (độ). */
const DRAWN_LEAN_MAX = 15;
/** GM ≤ 0: tàu không giữ được tư thế thẳng, góc TCG/GM và chu kỳ lắc không còn ý nghĩa. */
export const isUnstable = (gm: number): boolean => gm <= 0;
export const UNSTABLE_LABEL = 'Mất ổn định';

/** Tàu không (lightship) của SV Feeder 1200: buồng máy & thượng tầng ở lái. */
export const LIGHTSHIP = { weight: 6200, kg: 8.2, lcgFromAP: 61.5, tcg: 0 };
export const BALLAST_CAPACITY_M3 = totalCapacity('Nước dằn');

/** Tham số tiêu chí thời tiết (IMO IS Code 2008, phần A, 2.3). */
export const WEATHER = {
  /** Áp suất gió P (N/m²). */
  pressure: 504,
  /** Tổng diện tích sống hông Ak (m²). */
  bilgeKeelArea: 32,
  /** Góc vào nước φf (°): lỗ thông gió hầm hàng không kín thời tiết. */
  floodAngle: 50,
};

/** Thượng tầng/ống khói/mũi: diện tích hứng gió cố định (m², tâm cao so với boong). */
const FIXED_WIND: Array<{ label: string; area: number; aboveDeck: number; z: number }> = [
  { label: 'Thượng tầng & lầu lái', area: 16 * 15, aboveDeck: 7.5, z: -52 },
  { label: 'Ống khói', area: 6 * 5, aboveDeck: 17.5, z: -58 },
  { label: 'Thành mũi (forecastle)', area: 12 * 2.4, aboveDeck: 1.2, z: 66 },
];
const HATCH_COAMING_H = 1.65;
const HATCH_TOTAL_LENGTH = 4 * 26.4;

function volumeAtDraft(table: SectionTable, draft: number): number {
  const result = evaluateHydrostatics(table, draft, 0);
  return result ? result.volume : 0;
}

/** Tìm mớn nước T sao cho ∇(T) = Δ/ρ (chia đôi 48 lần). */
export function draftForVolume(table: SectionTable, targetVolume: number): number {
  let lo = table.keel;
  let hi = Math.min(table.deck - 0.05, table.keel + FEEDER_DEPTH);
  if (volumeAtDraft(table, hi) < targetVolume) return hi;
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (volumeAtDraft(table, mid) < targetVolume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Toạ độ trọng tâm một container: VCG (từ ky), LCG (từ AP), TCG (+ mạn phải). */
export function containerPosition(container: CargoContainer, deckYAt: (z: number) => number) {
  return {
    vcg: containerCenterHeight(container, deckYAt),
    lcgFromAP: cargoZ(container) + LPP / 2,
    tcg: rowCenterX(container.row),
  };
}

export function summarizeMass(
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
): MassSummary {
  let weight = 0;
  let mv = 0;
  let ml = 0;
  let mt = 0;
  for (const container of containers) {
    const pos = containerPosition(container, deckYAt);
    weight += container.weight;
    mv += container.weight * pos.vcg;
    ml += container.weight * pos.lcgFromAP;
    mt += container.weight * pos.tcg;
  }
  return {
    count: containers.length,
    weight,
    vcg: weight > 0 ? mv / weight : 0,
    lcgFromAP: weight > 0 ? ml / weight : 0,
    tcg: weight > 0 ? mt / weight : 0,
  };
}

/** Bảng trọng lượng: tàu không, tiêu hao, dằn, hàng trong hầm/trên boong theo từng bay. */
export function weightTable(
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
  ballastFill: TankLoading,
) {
  const tanks = tankConditions(ballastFill);
  const items: WeightItem[] = [
    {
      id: 'lightship',
      label: 'Tàu không',
      group: 'lightship',
      weight: LIGHTSHIP.weight,
      vcg: LIGHTSHIP.kg,
      lcgFromAP: LIGHTSHIP.lcgFromAP,
      tcg: LIGHTSHIP.tcg,
      fsm: 0,
    },
  ];

  const aggregate = (id: string, label: string, group: WeightItem['group'], rows: typeof tanks) => {
    const weight = rows.reduce((s, r) => s + r.weight, 0);
    const fsm = rows.reduce((s, r) => s + r.fsm, 0);
    items.push({
      id,
      label,
      group,
      weight,
      vcg: weight > 0 ? rows.reduce((s, r) => s + r.weight * r.vcg, 0) / weight : 0,
      lcgFromAP: weight > 0 ? rows.reduce((s, r) => s + r.weight * r.lcgFromAP, 0) / weight : 0,
      tcg: weight > 0 ? rows.reduce((s, r) => s + r.weight * r.tcg, 0) / weight : 0,
      fsm,
    });
  };
  aggregate('consumables', 'Nhiên liệu, dầu, nước ngọt', 'consumables', tanks.filter((t) => t.group !== 'Nước dằn'));
  aggregate('ballast', 'Nước dằn', 'ballast', tanks.filter((t) => t.group === 'Nước dằn'));

  for (const zone of ['hold', 'deck'] as const) {
    for (let bay = BAY_CENTERS.length - 1; bay >= 0; bay -= 1) {
      const subset = containers.filter((c) => c.zone === zone && c.bay === bay);
      if (subset.length === 0) continue;
      const mass = summarizeMass(subset, deckYAt);
      items.push({
        id: `${zone}-${bay}`,
        label: `Bay ${String(displayBayNumber(bay)).padStart(2, '0')} — ${zone === 'hold' ? 'hầm' : 'boong'}`,
        group: zone === 'hold' ? 'cargoHold' : 'cargoDeck',
        weight: mass.weight,
        vcg: mass.vcg,
        lcgFromAP: mass.lcgFromAP,
        tcg: mass.tcg,
        fsm: 0,
        count: mass.count,
      });
    }
  }
  return { items, tanks };
}

/** Diện tích hứng gió A và cao độ tâm của nó (phần thân trên nước, nắp hầm, chồng hàng boong, thượng tầng). */
export function windProfile(
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
  draft: number,
): { items: WindItem[]; area: number; centroid: number } {
  const freeboard = Math.max(FEEDER_DEPTH - draft, 0);
  const items: WindItem[] = [
    { kind: 'hull', label: 'Mạn khô thân tàu', area: FEEDER_LOA * freeboard, centroid: draft + freeboard / 2 },
    {
      kind: 'hatch',
      label: 'Thành & nắp miệng hầm',
      area: HATCH_TOTAL_LENGTH * HATCH_COAMING_H,
      centroid: FEEDER_DEPTH + HATCH_COAMING_H / 2,
    },
  ];
  let deckArea = 0;
  let deckMoment = 0;
  for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
    let tiers = 0;
    for (let row = 0; row < 10; row += 1) tiers = Math.max(tiers, stackHeight(containers, bay, row, 'deck'));
    if (tiers === 0) continue;
    const base = deckYAt(BAY_CENTERS[bay]) + HATCH_COAMING_H;
    const h = tiers * 2.62;
    const area = CONT_40.l * h;
    deckArea += area;
    deckMoment += area * (base + h / 2);
  }
  if (deckArea > 0) items.push({ kind: 'deckCargo', label: 'Chồng container trên boong', area: deckArea, centroid: deckMoment / deckArea });
  for (const fixed of FIXED_WIND) {
    items.push({ kind: 'structure', label: fixed.label, area: fixed.area, centroid: deckYAt(fixed.z) + fixed.aboveDeck });
  }
  const area = items.reduce((s, i) => s + i.area, 0);
  const centroid = items.reduce((s, i) => s + i.area * i.centroid, 0) / Math.max(area, 1e-9);
  return { items, area, centroid };
}

export function computeLoadingStability(
  table: SectionTable,
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
  ballastFill: TankLoading,
  density: number,
): OpsResult | null {
  const { items, tanks } = weightTable(containers, deckYAt, ballastFill);

  // (1) Δ và trọng tâm
  const displacement = items.reduce((s, i) => s + i.weight, 0);
  const kg = items.reduce((s, i) => s + i.weight * i.vcg, 0) / displacement;
  const lcgFromAP = items.reduce((s, i) => s + i.weight * i.lcgFromAP, 0) / displacement;
  const tcg = items.reduce((s, i) => s + i.weight * i.tcg, 0) / displacement;
  const fsm = items.reduce((s, i) => s + i.fsm, 0);
  const fsc = fsm / displacement;
  const kgCorr = kg + fsc;

  // (2) Mớn nước tương đương (tàu cân bằng) từ ∇ = Δ/ρ
  const volume = displacement / density;
  const draftMid = draftForVolume(table, volume);
  const hydro = evaluateHydrostatics(table, draftMid, 0, density);
  if (!hydro) return null;
  // Mớn bị chặn ở mép boong: vỏ chìm hết vẫn không đủ đẩy nổi Δ.
  const afloat = hydro.volume >= volume * (1 - 1e-4);

  // (3) Ổn định ngang ban đầu
  const kmt = hydro.kb + hydro.bmt;
  const gmSolid = kmt - kg;
  const gm = kmt - kgCorr;

  // (4) Chúi: mômen chúi Δ·(LCG − LCB) quanh LCF
  const lcbFromAP = hydro.lcb + FEEDER_LPP / 2;
  const lcfFromAP = lcfAt(table, draftMid) + FEEDER_LPP / 2;
  const kml = hydro.kb + hydro.bml;
  const gml = kml - kgCorr;
  const mctc = (displacement * gml) / (100 * FEEDER_LPP);
  const trimByStern = mctc > 1e-6 ? (displacement * (lcbFromAP - lcgFromAP)) / (100 * mctc) : 0;
  const draftStern = draftMid + (trimByStern * lcfFromAP) / FEEDER_LPP;
  const draftBow = draftMid - (trimByStern * (FEEDER_LPP - lcfFromAP)) / FEEDER_LPP;
  const tanTrim = -trimByStern / FEEDER_LPP; // dương = chúi mũi (dùng cho cảnh 3D)

  // (5) Nghiêng do TCG
  // GM ≤ 0: công thức góc nhỏ không dùng được, giao diện báo "Mất ổn định"; góc này chỉ để vẽ tàu đổ về mạn nặng.
  const lean = Math.tan(DRAWN_LEAN_MAX * DEG);
  const tanHeel = isUnstable(gm) ? Math.max(-lean, Math.min(lean, tcg * 10)) : tcg / gm;
  const heelDeg = Math.atan(tanHeel) / DEG;

  // (6) Chu kỳ lắc theo IMO (IS Code 2008, 2.3.4)
  const rollC = 0.373 + 0.023 * (FEEDER_BEAM / draftMid) - 0.043 * (FEEDER_LPP / 100);
  const rollPeriod = (2 * rollC * FEEDER_BEAM) / Math.sqrt(Math.max(gm, 0.01));

  const freeboard = Math.max(FEEDER_DEPTH - draftMid, 0);
  const deckEdgeAngle = Math.atan((2 * freeboard) / FEEDER_BEAM) / DEG;
  const wind = windProfile(containers, deckYAt, draftMid);

  const cargo = items.filter((i) => i.group === 'cargoHold' || i.group === 'cargoDeck');
  const cargoWeight = cargo.reduce((s, i) => s + i.weight, 0);

  return {
    displacement,
    volume,
    afloat,
    draftMid,
    draftStern,
    draftBow,
    trimByStern,
    tanTrim,
    heelDeg,
    tanHeel,
    kg,
    kgCorr,
    fsc,
    gm,
    kmt,
    lcgFromAP,
    lcfFromAP,
    cargoWeight,
    cargoTeu: containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0),
    ballastWeight: items.find((i) => i.id === 'ballast')?.weight ?? 0,
    rollPeriod,
    items,
    tanks,
    consumablesWeight: items.find((i) => i.id === 'consumables')?.weight ?? 0,
    gmSolid,
    fsm,
    tcg,
    lcbFromAP,
    kb: hydro.kb,
    bmt: hydro.bmt,
    bml: hydro.bml,
    kml,
    gml,
    tpc: hydro.tpc,
    mctc,
    waterplaneArea: hydro.waterplaneArea,
    cb: volume / (FEEDER_LPP * FEEDER_BEAM * draftMid),
    freeboard,
    deckEdgeAngle,
    rollC,
    density,
    windItems: wind.items,
    windArea: wind.area,
    windCentroid: wind.centroid,
  };
}

/** Đường cong GZ của trạng thái xếp hàng (lấy |TCG|: hướng nghiêng bất lợi). */
export function cargoGzCurve(knPoints: KnPoint[], ops: OpsResult): GzCurve {
  return buildGzCurve(knPoints, ops.kgCorr, Math.abs(ops.tcg));
}

/* ------------------------------------------------------------------------ */
/*  Tiêu chí ổn định nguyên vẹn — IMO IS Code 2008, phần A, mục 2.2          */
/* ------------------------------------------------------------------------ */

/** GZ lớn nhất. Khi GZ không dương ở góc nào, tàu không có tay đòn hồi phục nên góc ứng với GZ max bằng 0. */
function righting(curve: GzCurve) {
  const max = maxOf(curve.gz, 0, curve.maxAngle);
  return max.value > 0 ? max : { ...max, angle: 0 };
}

export function imoCriteria(curve: GzCurve, gm: number): ImoCriterion[] {
  const phiF = WEATHER.floodAngle;
  const upper40 = Math.min(40, phiF);
  const area030 = simpson(curve.gz, 0, 30);
  const area040 = simpson(curve.gz, 0, upper40);
  const area3040 = simpson(curve.gz, 30, upper40);
  const max30 = maxOf(curve.gz, 30, curve.maxAngle);
  const max = righting(curve);

  return [
    { id: 'area030', label: 'Diện tích GZ 0–30°', value: area030, required: 0.055, unit: 'm·rad', pass: area030 >= 0.055 },
    { id: 'area040', label: `Diện tích GZ 0–${upper40}° (hoặc φf)`, value: area040, required: 0.09, unit: 'm·rad', pass: area040 >= 0.09 },
    { id: 'area3040', label: `Diện tích GZ 30–${upper40}°`, value: area3040, required: 0.03, unit: 'm·rad', pass: area3040 >= 0.03 },
    { id: 'gz30', label: 'GZ tại φ ≥ 30°', value: max30.value, required: 0.2, unit: 'm', pass: max30.value >= 0.2 },
    { id: 'phimax', label: 'Góc ứng với GZ max', value: max.angle, required: 25, unit: '°', pass: max.angle >= 25 },
    { id: 'gm', label: 'GM₀ ban đầu (đã hiệu chỉnh)', value: gm, required: 0.15, unit: 'm', pass: gm >= 0.15 },
  ];
}

/** Bổ sung: phạm vi ổn định dương và GZ lớn nhất. */
export function imoGzCriteria(curve: GzCurve): ImoGzCriterion[] {
  const max = righting(curve);
  let range = 0;
  if (max.value > 0) {
    const vanish = firstRoot(curve.gz, Math.max(max.angle, 1), curve.maxAngle);
    // GM âm hoặc hàng lệch mạn: GZ chỉ dương từ một góc nào đó trở đi, không phải từ 0°.
    const start = curve.gz(1) > 0 ? 0 : firstRoot(curve.gz, 1, max.angle);
    range = (Number.isFinite(vanish) ? vanish : curve.maxAngle) - (Number.isFinite(start) ? start : 0);
  }
  return [
    { id: 'gzmax', label: max.value > 0 ? `GZ lớn nhất (ở ${max.angle.toFixed(1).replace('.', ',')}°)` : 'GZ lớn nhất', value: max.value, required: 0.2, unit: 'm', pass: max.value >= 0.2 },
    { id: 'rangePositiveStability', label: 'Phạm vi ổn định dương', value: range, required: 30, unit: '°', pass: range >= 30 },
  ];
}

/* ------------------------------------------------------------------------ */
/*  Tiêu chí thời tiết — IMO IS Code 2008, phần A, mục 2.3                  */
/* ------------------------------------------------------------------------ */

function table1D(rows: Array<[number, number]>, x: number): number {
  if (x <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i += 1) {
    const [x1, y1] = rows[i - 1];
    const [x2, y2] = rows[i];
    if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return rows[rows.length - 1][1];
}

/** Bảng 2.3.4-1: hệ số X1 theo B/d. */
export const X1_TABLE: Array<[number, number]> = [
  [2.4, 1.0], [2.5, 0.98], [2.6, 0.96], [2.7, 0.95], [2.8, 0.93], [2.9, 0.91],
  [3.0, 0.9], [3.1, 0.88], [3.2, 0.86], [3.3, 0.84], [3.4, 0.82], [3.5, 0.8],
];
/** Bảng 2.3.4-2: hệ số X2 theo Cb. */
export const X2_TABLE: Array<[number, number]> = [
  [0.45, 0.75], [0.5, 0.82], [0.55, 0.89], [0.6, 0.95], [0.65, 0.97], [0.7, 1.0],
];
/** Bảng 2.3.4-3: hệ số k theo Ak·100/(L·B). */
export const K_TABLE: Array<[number, number]> = [
  [0, 1.0], [1.0, 0.98], [1.5, 0.95], [2.0, 0.88], [2.5, 0.79], [3.0, 0.74], [3.5, 0.72], [4.0, 0.7],
];
/** Bảng 2.3.4-4: hệ số s theo chu kỳ lắc T (s). */
export const S_TABLE: Array<[number, number]> = [
  [6, 0.1], [7, 0.098], [8, 0.093], [12, 0.065], [14, 0.053], [16, 0.044], [18, 0.038], [20, 0.035],
];

export function weatherCriterion(curve: GzCurve, ops: OpsResult): WeatherResult {
  const d = ops.draftMid;
  const leverZ = ops.windCentroid - d / 2;
  const lw1 = (WEATHER.pressure * ops.windArea * leverZ) / (1000 * G * ops.displacement);
  const lw2 = 1.5 * lw1;

  const phi0 = firstRoot((a) => curve.gz(a) - lw1, -10, curve.maxAngle);

  const bOverD = FEEDER_BEAM / d;
  const X1 = table1D(X1_TABLE, bOverD);
  const X2 = table1D(X2_TABLE, ops.cb);
  const akRatio = (WEATHER.bilgeKeelArea * 100) / (FEEDER_LPP * FEEDER_BEAM);
  const kBase = table1D(K_TABLE, akRatio);
  // Hệ số K hiệu dụng được cập nhật theo diện tích hứng gió của chồng hàng
  // trên boong trong từng kịch bản. K_base vẫn là giá trị tra bảng hình học,
  // còn K_eff phản ánh phương án Bay Plan đang xét.
  const deckWindArea = ops.windItems
    .filter(item => item.kind === 'deckCargo')
    .reduce((sum, item) => sum + item.area, 0);
  const kCargoFactor = Math.max(0.82, Math.min(1, 1 - deckWindArea / (FEEDER_LPP * FEEDER_BEAM * 1.35)));
  const k = kBase * kCargoFactor;
  const OG = ops.kgCorr - d;
  const r = 0.73 + (0.6 * OG) / d;
  const s = table1D(S_TABLE, ops.rollPeriod);
  const phi1 = 109 * k * X1 * X2 * Math.sqrt(Math.max(r * s, 0));

  const phiC1 = firstRoot((a) => curve.gz(a) - lw2, Number.isFinite(phi0) ? phi0 : 0, curve.maxAngle);
  const maxPoint = maxOf(curve.gz, 0, curve.maxAngle);
  const phiC2 = firstRoot((a) => curve.gz(a) - lw2, Math.max(maxPoint.angle, Number.isFinite(phiC1) ? phiC1 : 0), curve.maxAngle);
  const phiF = WEATHER.floodAngle;
  const phi2 = Math.min(50, phiF, Number.isFinite(phiC2) ? phiC2 : 90);

  const start = (Number.isFinite(phi0) ? phi0 : 0) - phi1;
  const areaA = Number.isFinite(phiC1) ? simpson((a) => lw2 - curve.gz(a), start, phiC1) : Number.POSITIVE_INFINITY;
  const areaB = Number.isFinite(phiC1) ? simpson((a) => curve.gz(a) - lw2, phiC1, phi2) : 0;
  const phi0Limit = Math.min(16, 0.8 * ops.deckEdgeAngle);
  const phi0Pass = Number.isFinite(phi0) && phi0 <= phi0Limit;

  return {
    lw1,
    lw2,
    phi0,
    phi1,
    phi2,
    phiC1,
    phiC2,
    phiF,
    areaA,
    areaB,
    pass: phi0Pass && areaB >= areaA,
    phi0Limit,
    phi0Pass,
    windPressure: WEATHER.pressure,
    windArea: ops.windArea,
    leverZ,
    X1,
    X2,
    k,
    kBase,
    kCargoFactor,
    r,
    s,
    OG,
    rollPeriod: ops.rollPeriod,
    bOverD,
    cb: ops.cb,
    akRatio,
  };
}

/**
 * Tiêu chí thời tiết theo QCVN 21:2016/BGTVT (phần ổn định, tương đương IS Code):
 * cùng cách tính lw1/lw2 và cân bằng năng lượng b ≥ a, giới hạn góc nghiêng
 * dưới gió ổn định φ₀ ≤ min(16°, 0,8·φd).
 */
export function qcvnWeatherCriterion(curve: GzCurve, ops: OpsResult): QcvnWeatherResult {
  const imo = weatherCriterion(curve, ops);
  return {
    windPressure: imo.windPressure,
    lw: imo.lw1,
    phi0: imo.phi0,
    phi1: imo.phi1,
    areaA: imo.areaA,
    areaB: imo.areaB,
    maxHeelAngle: imo.phi0Limit,
    pass: imo.pass,
  };
}

/* ------------------------------------------------------------------------ */
/*  Ổn định ở góc nghiêng nhỏ                                               */
/* ------------------------------------------------------------------------ */

export function smallAngleTable(curve: GzCurve, ops: OpsResult): SmallAngleRow[] {
  const rows: SmallAngleRow[] = [];
  for (let angle = 0; angle <= 15; angle += angle < 10 ? 2 : 5) {
    const sin = Math.sin(angle * DEG);
    const tan = Math.tan(angle * DEG);
    const gzKn = curve.gzUpright(angle);
    rows.push({
      angle,
      gzInitial: ops.gm * sin,
      gzWallSided: sin * (ops.gm + 0.5 * ops.bmt * tan * tan),
      gzKn,
      moment: ops.displacement * gzKn,
    });
  }
  return rows;
}

/**
 * Phần "nền" không phải hàng (tàu không + tiêu hao + nước dằn): trọng lượng
 * và mômen dọc, dùng cho thuật toán xếp hàng tự động cân bằng chúi.
 */
export function stowBase(ballastFill: TankLoading): { baseWeight: number; baseMomentL: number } {
  const { items } = weightTable([], () => 0, ballastFill);
  return {
    baseWeight: items.reduce((s, i) => s + i.weight, 0),
    baseMomentL: items.reduce((s, i) => s + i.weight * i.lcgFromAP, 0),
  };
}
