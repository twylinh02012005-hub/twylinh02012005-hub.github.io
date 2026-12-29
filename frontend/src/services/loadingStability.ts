import { evaluateHydrostatics, type SectionTable } from './hydrostatics';
import { lcfAt } from './stabilityCurves';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LPP } from './shipConstants';
import {
  countTeu,
  BAY_CENTERS, cargoZ,
  LPP,
  containerCenterHeight,
  displayBayNumber,
  rowCenterX,
  type CargoContainer,
  type CargoZone,
} from './stowage';
import { tankConditions, totalCapacity, type TankLoading } from './tanks';
import { buildGzCurve, firstRoot, maxOf, simpson, type GzCurve } from './gzCurve';
import { WEATHER } from './weatherCriterion';
import { windProfile } from './windage';
import type {
  ImoCriterion,
  ImoGzCriterion,
  KnPoint,
  MassSummary,
  OpsResult,
  SmallAngleRow,
  WeightItem,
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
 * 7. Chu kỳ lắc:         T_φ = 2·C·B/√GM₀ ,  C = 0,373 + 0,023·B/d − 0,043·L/100
 * 8. GZ(φ) = KN(φ) − KG_f·sinφ − TCG·cosφ → tiêu chí IMO IS Code 2008; thời tiết theo QCVN 21 (weatherCriterion.ts).
 */

const DEG = Math.PI / 180;

/** Góc đổ về mạn nặng khi vẽ tàu mất ổn định (độ). */
const DRAWN_LEAN_MAX = 15;
/** GM ≤ 0: tàu không giữ được tư thế thẳng, góc TCG/GM và chu kỳ lắc không còn ý nghĩa. */
/** GM₀ nhỏ nhất đã hiệu chỉnh mặt thoáng (m). */
export const GM_MIN = 0.15;
export const isUnstable = (gm: number): boolean => gm <= 0;
export const UNSTABLE_LABEL = 'Mất ổn định';

/** Tàu không (lightship) của SV Feeder 1200: buồng máy & thượng tầng ở lái. */
export const LIGHTSHIP = { weight: 6200, kg: 8.2, lcgFromAP: 61.5, tcg: 0 };
/** Tỷ trọng nước biển, dùng cho mớn tàu không (mớn nhỏ nhất). */
const SEA_WATER = 1.025;
export const BALLAST_CAPACITY_M3 = totalCapacity('Nước dằn');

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

/** Tên và nhóm của phần hàng một bay trong bảng trọng lượng. */
export const bayItem = (zone: CargoZone, bay: number): Pick<WeightItem, 'id' | 'label' | 'group'> => ({
  id: `${zone}-${bay}`,
  label: `Bay ${String(displayBayNumber(bay)).padStart(2, '0')} — ${zone === 'hold' ? 'hầm' : 'boong'}`,
  group: zone === 'hold' ? 'cargoHold' : 'cargoDeck',
});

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
        ...bayItem(zone, bay),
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

  // (6) Chu kỳ lắc theo QCVN 21:2025/BGTVT, Phần 10, 2.1.5-1
  const rollC = 0.373 + 0.023 * (FEEDER_BEAM / draftMid) - 0.043 * (FEEDER_LPP / 100);
  const rollPeriod = (2 * rollC * FEEDER_BEAM) / Math.sqrt(Math.max(gm, 0.01));

  const freeboard = Math.max(FEEDER_DEPTH - draftMid, 0);
  const deckEdgeAngle = Math.atan((2 * freeboard) / FEEDER_BEAM) / DEG;
  const wind = windProfile(containers, deckYAt, draftMid, draftForVolume(table, LIGHTSHIP.weight / SEA_WATER));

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
    cargoTeu: countTeu(containers),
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
    { id: 'gm', label: 'GM₀ ban đầu (đã hiệu chỉnh)', value: gm, required: GM_MIN, unit: 'm', pass: gm >= GM_MIN },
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
