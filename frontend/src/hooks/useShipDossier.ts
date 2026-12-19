import { useDeferredValue, useMemo } from 'react';
import { FEEDER_BEAM, FEEDER_LPP } from '../services/containerShip';
import { buildSectionTable, evaluateHydrostatics } from '../services/hydrostatics';
import {
  computeLoadingStability,
  imoCriteria,
  weatherCriterion,
} from '../services/loadingStability';
import {
  buildStationPolygons,
  computeKnCurve,
  hydrostaticRows,
} from '../services/stabilityCurves';
import type { CargoContainer } from '../services/stowage';
import type {
  HydrostaticRow,
  ImoCriterion,
  KnPoint,
  OpsResult,
  PointCloudData,
  WeatherResult,
} from '../types/ship';

export interface DossierData {
  rows: HydrostaticRow[];
  kn: KnPoint[];
  draft: number;
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
}

/**
 * Hồ sơ tàu suy từ đám mây điểm vỏ:
 * - Bảng thủy tĩnh theo mớn nước từ bảng tiết diện ngang.
 * - Bảng KN/GZ tại mớn nước hiện tại bằng cách quay mặt cắt ngang.
 * - Trạng thái xếp dỡ (KG, Δ, mớn mũi/lái, trim, heel, chu kỳ lắc,
 *   tiêu chí IMO và thời tiết) tính từ danh sách hàng hoá hiện tại.
 */
export function useShipDossier(
  cloud: PointCloudData | null,
  slices: number,
  draft: number,
  kg: number,
  containers: CargoContainer[],
  ballastFill: number,
  density: number,
  deckYAt: (z: number) => number,
): DossierData {
  const positions = cloud?.positions ?? null;
  const deferredDraft = useDeferredValue(draft);
  const deferredContainers = useDeferredValue(containers);
  const deferredBallast = useDeferredValue(ballastFill);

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

  const knCargo = useMemo(() => {
    if (!stations || !ops) return [];
    return computeKnCurve(stations, ops.volume, ops.kgCorr);
  }, [stations, ops]);

  const criteria = useMemo(
    () => (ops && knCargo.length > 0 ? imoCriteria(knCargo, ops.gm) : []),
    [ops, knCargo],
  );

  const weather = useMemo(
    () => (ops && knCargo.length > 0 ? weatherCriterion(knCargo, ops) : null),
    [ops, knCargo],
  );

  return { rows, kn, draft: deferredDraft, ops, criteria, weather };
}
