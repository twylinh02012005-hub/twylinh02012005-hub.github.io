import { buildFeederHull } from '../containerShip';
import { buildSectionTable } from '../hydrostatics';
import {
  cargoGzCurve, computeLoadingStability, imoCriteria, imoGzCriteria,
} from '../loadingStability';
import { weatherCriterion } from '../weatherCriterion';
import { computeStrength, referenceLimits } from '../longitudinalStrength';
import { BERTH_DEPTH } from '../shipConstants';
import { sampleSurfacePoints } from '../pointCloud';
import { assessLoading } from '../safetyAssessment';
import { buildStationPolygons, computeKnCurve } from '../stabilityCurves';
import type { CargoContainer } from '../stowage';
import type { TankLoading } from '../tanks';
import { blindDistance } from '../visibility';

// Cùng tham số mặc định với ứng dụng (settingsSlice, useShipPointCloud, useShipDossier).
const hull = buildFeederHull();
const positions = sampleSurfacePoints(hull.geometry, 90_000, {
  seed: 7,
  triangleFilter: (_centroidY, _normalY, part) => part === 1,
});
export const table = buildSectionTable(positions, { slices: 64 });
export const stations = buildStationPolygons(positions, 48)!;
export const limits = referenceLimits(table)!;

export interface Loading {
  containers: CargoContainer[];
  ballastFill: number;
  tankFills?: TankLoading;
  density: number;
}

/** Tính một trạng thái tải theo đúng chuỗi của useShipDossier. */
export function evaluate({ containers, ballastFill, tankFills, density }: Loading) {
  const tanks = tankFills ?? ballastFill;
  const ops = computeLoadingStability(table, containers, hull.deckYAt, tanks, density)!;
  const curve = cargoGzCurve(computeKnCurve(stations, ops.volume, ops.kgCorr), ops);
  const criteria = imoCriteria(curve, ops.gm);
  const gzCriteria = imoGzCriteria(curve);
  const weather = weatherCriterion(curve, ops);
  const strength = computeStrength(stations, limits, containers, tanks, density)!;
  const blind = blindDistance(containers, ops, hull.deckYAt);
  const safety = assessLoading({ containers, ops, criteria, weather, strength, blind, clearance: null, berthDepth: BERTH_DEPTH });
  const level = (id: string) => safety.checks.find((c) => c.id === id)?.level;
  return { ops, criteria, gzCriteria, weather, strength, blind, safety, level };
}
