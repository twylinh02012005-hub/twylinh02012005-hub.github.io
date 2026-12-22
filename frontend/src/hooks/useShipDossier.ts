import { useDeferredValue, useMemo } from 'react';
import { FEEDER_BEAM, FEEDER_LPP } from '../services/containerShip';
import { buildSectionTable, evaluateHydrostatics } from '../services/hydrostatics';
import {
  cargoGzCurve,
  computeLoadingStability,
  containerPosition,
  imoCriteria,
  imoGzCriteria,
  qcvnWeatherCriterion,
  smallAngleTable,
  summarizeMass,
  weatherCriterion,
} from '../services/loadingStability';
import {
  buildStationPolygons,
  computeKnCurve,
  hydrostaticRows,
} from '../services/stabilityCurves';
import type { CargoContainer } from '../services/stowage';
import type { LastOperation } from '../features/stowage/stowageSlice';
import type {
  HydrostaticRow,
  ImoCriterion,
  ImoGzCriterion,
  ImpactResult,
  KnPoint,
  OpsResult,
  PointCloudData,
  QcvnWeatherResult,
  SmallAngleRow,
  WeatherResult,
} from '../types/ship';

export interface DossierData {
  rows: HydrostaticRow[];
  kn: KnPoint[];
  draft: number;
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  qcvnWeather: QcvnWeatherResult | null;
  gzCriteria: ImoGzCriterion[];
  /** KN tại lượng chiếm nước của trạng thái xếp hàng (dựng GZ có kể KG_f, TCG). */
  cargoKn: KnPoint[];
  smallAngle: SmallAngleRow[];
  impact: ImpactResult | null;
}

/** So sánh danh sách container trước/sau: hàng xếp thêm, hàng dỡ, hàng di chuyển. */
function diffContainers(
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
    if (old.bay === c.bay && old.row === c.row && old.tier === c.tier && old.zone === c.zone) continue;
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

/**
 * Hồ sơ tàu suy từ đám mây điểm vỏ:
 * - Bảng thủy tĩnh theo mớn nước từ bảng tiết diện ngang.
 * - Bảng KN/GZ tại mớn nước hiện tại bằng cách quay mặt cắt ngang.
 * - Trạng thái xếp dỡ (KG, FSC, Δ, mớn mũi/lái, trim, heel, chu kỳ lắc,
 *   tiêu chí IMO và thời tiết) tính từ danh sách hàng hoá hiện tại.
 * - Ảnh hưởng của thao tác gần nhất (trước ↔ sau).
 */
export function useShipDossier(
  cloud: PointCloudData | null,
  slices: number,
  draft: number,
  kg: number,
  containers: CargoContainer[],
  ballastFill: import('../services/tanks').TankLoading,
  density: number,
  deckYAt: (z: number) => number,
  lastOp: LastOperation | null,
): DossierData {
  const positions = cloud?.positions ?? null;
  const deferredDraft = useDeferredValue(draft);
  const deferredContainers = useDeferredValue(containers);
  const deferredBallast = useDeferredValue(ballastFill);
  const deferredLastOp = useDeferredValue(lastOp);

  const table = useMemo(
    () => (positions ? buildSectionTable(positions, { slices }) : null),
    [positions, slices],
  );

  const rows = useMemo(
    () => (table ? hydrostaticRows(table, kg, FEEDER_LPP, FEEDER_BEAM) : []),
    [table, kg],
  );

  const stations = useMemo(
    () => (positions ? buildStationPolygons(positions, 48) : null),
    [positions],
  );

  const kn = useMemo(() => {
    if (!table || !stations) return [];
    const result = evaluateHydrostatics(table, deferredDraft, kg);
    if (!result) return [];
    return computeKnCurve(stations, result.volume, kg);
  }, [table, stations, deferredDraft, kg]);

  const ops = useMemo(() => {
    if (!table) return null;
    return computeLoadingStability(table, deferredContainers, deckYAt, deferredBallast, density);
  }, [table, deferredContainers, deferredBallast, density, deckYAt]);

  const cargoKn = useMemo(() => {
    if (!stations || !ops) return [];
    return computeKnCurve(stations, ops.volume, ops.kgCorr);
  }, [stations, ops]);

  const curve = useMemo(
    () => (ops && cargoKn.length > 0 ? cargoGzCurve(cargoKn, ops) : null),
    [ops, cargoKn],
  );

  const criteria = useMemo(() => (ops && curve ? imoCriteria(curve, ops.gm) : []), [ops, curve]);
  const weather = useMemo(() => (ops && curve ? weatherCriterion(curve, ops) : null), [ops, curve]);
  const qcvnWeather = useMemo(
    () => (ops && curve ? qcvnWeatherCriterion(curve, ops) : null),
    [ops, curve],
  );
  const gzCriteria = useMemo(() => (curve ? imoGzCriteria(curve) : []), [curve]);
  const smallAngle = useMemo(
    () => (ops && curve ? smallAngleTable(curve, ops) : []),
    [ops, curve],
  );

  const impact = useMemo((): ImpactResult | null => {
    if (!table || !ops || !deferredLastOp) return null;
    const before = computeLoadingStability(
      table,
      deferredLastOp.prevContainers,
      deckYAt,
      deferredLastOp.prevTanks,
      deferredLastOp.prevDensity,
    );
    if (!before) return null;
    const diff = diffContainers(deferredLastOp.prevContainers, deferredContainers, deckYAt);
    return {
      opId: deferredLastOp.id,
      label: deferredLastOp.label,
      kind: deferredLastOp.kind,
      ...diff,
      before,
      after: ops,
    };
  }, [table, ops, deferredLastOp, deferredContainers, deferredBallast, density, deckYAt]);

  return {
    rows,
    kn,
    draft: deferredDraft,
    ops,
    criteria,
    weather,
    qcvnWeather,
    gzCriteria,
    cargoKn,
    smallAngle,
    impact,
  };
}
