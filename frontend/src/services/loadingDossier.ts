import { FEEDER_BEAM, FEEDER_LPP } from './shipConstants';
import { buildSectionTable, type SectionTable } from './hydrostatics';
import {
  cargoGzCurve,
  computeLoadingStability,
  containerPosition,
  imoCriteria,
  imoGzCriteria,
  smallAngleTable,
  summarizeMass,
} from './loadingStability';
import { weatherCriterion } from './weatherCriterion';
import {
  buildStationPolygons,
  hydrostaticRows,
  type StationPolygons,
} from './stabilityCurves';
import { computeStrength, referenceLimits } from './longitudinalStrength';
import { blindDistance } from './visibility';
import type { CargoContainer } from './stowage';
import type { TankLoading } from './tanks';
import type { LastOperation } from './operations';
import type { PlannedLoading } from './safetyAssessment';
import type {
  HydrostaticRow,
  ImoCriterion,
  ImoGzCriterion,
  ImpactResult,
  KnPoint,
  KnRow,
  OpsResult,
  SmallAngleRow,
  StrengthLimits,
  StrengthResult,
  WeatherResult,
} from '../types/ship';

export interface DossierData {
  /** Hàng đã dùng để tính hồ sơ này. */
  containers: CargoContainer[] | null;
  rows: HydrostaticRow[];
  knRows: KnRow[];
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  gzCriteria: ImoGzCriterion[];
  /** KN tại lượng chiếm nước của trạng thái xếp hàng (dựng GZ có kể KG_f, TCG). */
  cargoKn: KnPoint[];
  smallAngle: SmallAngleRow[];
  strength: StrengthResult | null;
  blind: number | null;
  impact: ImpactResult | null;
  planned: PlannedLoading | null;
}

/** So sánh danh sách container trước/sau: hàng xếp thêm, hàng dỡ, hàng di chuyển. */
export function diffContainers(
  before: CargoContainer[],
  after: CargoContainer[],
  deckYAt: (z: number) => number,
) {
  const prev = new Map(before.map((c) => [c.id, c]));
  const next = new Map(after.map((c) => [c.id, c]));
  const loaded = after.filter((c) => !prev.has(c.id));
  const discharged = before.filter((c) => !next.has(c.id));
  let weight = 0;
  let dz = 0;
  let dx = 0;
  let dy = 0;
  let count = 0;
  for (const c of after) {
    const old = prev.get(c.id);
    if (!old) continue;
    // Cùng id nhưng khác khối lượng/cảng (xếp lại toàn bộ) coi như dỡ + xếp.
    if (old.weight !== c.weight || old.port !== c.port) {
      loaded.push(c);
      discharged.push(old);
      continue;
    }
    if (old.bay === c.bay && old.row === c.row && old.tier === c.tier && old.zone === c.zone && old.half === c.half) continue;
    const p1 = containerPosition(old, deckYAt);
    const p2 = containerPosition(c, deckYAt);
    weight += c.weight;
    dz += c.weight * (p2.vcg - p1.vcg);
    dx += c.weight * (p2.lcgFromAP - p1.lcgFromAP);
    dy += c.weight * (p2.tcg - p1.tcg);
    count += 1;
  }
  return {
    loaded: summarizeMass(loaded, deckYAt),
    discharged: summarizeMass(discharged, deckYAt),
    shifted: {
      count,
      weight,
      vcg: 0,
      lcgFromAP: 0,
      tcg: 0,
      dz: weight > 0 ? dz / weight : 0,
      dx: weight > 0 ? dx / weight : 0,
      dy: weight > 0 ? dy / weight : 0,
    },
  };
}

/** Trạng thái tải đem đi tính. Mọi kết quả trong hồ sơ lấy từ cùng một bản chụp này. */
export interface LoadState {
  containers: CargoContainer[];
  tanks: TankLoading;
  density: number;
  lastOp: LastOperation | null;
}

export interface SolvedState extends LoadState {
  ops: OpsResult;
  cargoKn: KnPoint[];
}

export interface HullModel {
  table: SectionTable;
  stations: StationPolygons;
  limits: StrengthLimits | null;
}

export const EMPTY_DOSSIER: Omit<DossierData, 'knRows' | 'planned'> = {
  containers: null,
  rows: [],
  ops: null,
  criteria: [],
  weather: null,
  gzCriteria: [],
  cargoKn: [],
  smallAngle: [],
  strength: null,
  blind: null,
  impact: null,
};

/** Trạng thái trước thao tác giữ nguyên suốt lượt cẩu, nên chỉ tính một lần cho mỗi thao tác. */
const beforeOp = new WeakMap<object, { table: SectionTable; ops: OpsResult | null }>();
function stateBefore(table: SectionTable, op: NonNullable<SolvedState['lastOp']>, previous: CargoContainer[], deckYAt: (z: number) => number): OpsResult | null {
  const solve = () => computeLoadingStability(table, previous, deckYAt, op.prevTanks, op.prevDensity);
  if (previous.length !== op.prevContainers.length) return solve();
  const known = beforeOp.get(op);
  if (known?.table === table) return known.ops;
  const ops = solve();
  beforeOp.set(op, { table, ops });
  return ops;
}

export function impactOf(table: SectionTable, solved: SolvedState, deckYAt: (z: number) => number): ImpactResult | null {
  const { lastOp, ops, containers, tanks, density } = solved;
  if (!lastOp) return null;
  // Cẩu còn đang xếp hàng của thao tác trước: hàng đó chưa lên tàu ở cả hai trạng thái nên không so.
  const aboard = new Set(containers.map((c) => c.id));
  const previous = lastOp.kind === 'load' ? lastOp.prevContainers.filter((c) => aboard.has(c.id)) : lastOp.prevContainers;
  // Dỡ nối tiếp: container bấm trước còn chờ cẩu thì coi như đã dỡ, để chỉ so phần của thao tác này.
  const had = new Set(previous.map((c) => c.id));
  const current = lastOp.kind === 'discharge' ? containers.filter((c) => had.has(c.id)) : containers;
  const after = current.length === containers.length ? ops : computeLoadingStability(table, current, deckYAt, tanks, density) ?? ops;
  const before = stateBefore(table, lastOp, previous, deckYAt);
  if (!before) return null;
  const sameWater = lastOp.prevTanks === tanks && lastOp.prevDensity === density;
  const base = sameWater ? before : computeLoadingStability(table, previous, deckYAt, tanks, density) ?? before;
  return {
    opId: lastOp.id,
    label: lastOp.label,
    kind: lastOp.kind,
    ...diffContainers(previous, current, deckYAt),
    before,
    base,
    after,
  };
}

/** Các mục còn lại của hồ sơ khi đã có đường cong KN; cả hàm chỉ mất vài mili giây. */
export function dossierOf({ table, stations, limits }: HullModel, solved: SolvedState, deckYAt: (z: number) => number): Omit<DossierData, 'knRows' | 'planned'> {
  const { ops, cargoKn, containers, tanks, density } = solved;
  const curve = cargoGzCurve(cargoKn, ops);
  return {
    containers,
    // KG và tỷ trọng của trạng thái tải, để MTC trong bảng khớp với bảng tính ổn định.
    rows: hydrostaticRows(table, ops.kgCorr, FEEDER_LPP, FEEDER_BEAM, density),
    ops,
    criteria: imoCriteria(curve, ops.gm),
    weather: weatherCriterion(curve, ops),
    gzCriteria: imoGzCriteria(curve),
    cargoKn,
    smallAngle: smallAngleTable(curve, ops),
    strength: computeStrength(stations, limits, containers, tanks, density),
    blind: blindDistance(containers, ops, deckYAt),
    impact: impactOf(table, solved, deckYAt),
  };
}

/** Hình dáng vỏ dùng cho mọi phép tính; chỉ dựng lại khi đám mây điểm hoặc số lát cắt đổi. */
export function buildHullModel(positions: Float32Array, slices: number): HullModel | null {
  const table = buildSectionTable(positions, { slices });
  const stations = buildStationPolygons(positions, 48);
  return stations && { table, stations, limits: referenceLimits(table) };
}

/** Trạng thái tải khi cẩu xếp xong cả phương án, để báo trước phương án có đạt không. */
export function plannedOf({ stations, limits }: HullModel, solved: Omit<SolvedState, 'lastOp'>, deckYAt: (z: number) => number): PlannedLoading {
  const { ops, cargoKn, containers, tanks, density } = solved;
  const curve = cargoGzCurve(cargoKn, ops);
  return {
    containers,
    ops,
    criteria: imoCriteria(curve, ops.gm),
    weather: weatherCriterion(curve, ops),
    strength: computeStrength(stations, limits, containers, tanks, density),
    blind: blindDistance(containers, ops, deckYAt),
  };
}

/** Hình vẽ không nghiêng quá góc này: gần GM = 0 góc tính được có thể tới gần 90°. */
const DRAWN_HEEL_MAX = 1;
/** tanφ dùng để vẽ; số hiện trên bảng vẫn lấy góc đã tính. */
export const drawnTanHeel = (tanHeel: number) => Math.max(-DRAWN_HEEL_MAX, Math.min(DRAWN_HEEL_MAX, tanHeel));

/** Tư thế nổi của mô hình 3D khi mặt nước ở cao độ `waterY`. */
export function floatingPose(ops: Pick<OpsResult, 'draftStern' | 'draftBow' | 'tanTrim' | 'tanHeel'>, waterY: number) {
  return {
    // Mô hình 3D xoay quanh giữa tàu nên dùng mớn tại đó, không dùng mớn tại LCF.
    sinkY: waterY - (ops.draftStern + ops.draftBow) / 2,
    trimRad: Math.atan(ops.tanTrim),
    // Mạn phải ở phía −x của cảnh nên nghiêng phải là góc quay dương quanh trục dọc.
    heelRad: Math.atan(drawnTanHeel(ops.tanHeel)),
  };
}
