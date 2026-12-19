import {
  convexHull,
  evaluateHydrostatics,
  polygonProperties,
  type Point2,
  type SectionTable,
} from './hydrostatics';
import type { HydrostaticRow, KnPoint } from '../types/ship';

/**
 * Tính đường cong KN bằng cách quay các mặt cắt ngang của thân tàu
 * quanh trục dọc và tìm mặt nước sao cho thể tích ngập bằng thể tích
 * mục tiêu (bisection), rồi suy ra toạ độ tâm nổi → KN.
 */

export interface StationPolygons {
  polygons: Point2[][];
  du: number;
}

export const KN_ANGLES = Array.from({ length: 17 }, (_, i) => i * 5);

export function buildStationPolygons(
  positions: Float32Array,
  stationCount = 48,
): StationPolygons | null {
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 2; i < positions.length; i += 3) {
    const z = positions[i];
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minZ) || maxZ - minZ < 1) return null;

  const du = (maxZ - minZ) / stationCount;
  const bins: Point2[][] = Array.from({ length: stationCount }, () => []);
  for (let i = 0; i < positions.length; i += 3) {
    const z = positions[i + 2];
    const index = Math.min(Math.floor((z - minZ) / du), stationCount - 1);
    bins[index].push([positions[i], positions[i + 1]]);
  }

  const polygons = bins.map((points) => {
    if (points.length < 3) return [] as Point2[];
    return convexHull(points);
  });
  return { polygons, du };
}

function clipBelow(polygon: Point2[], h: number): Point2[] {
  if (polygon.length === 0) return [];
  const out: Point2[] = [];
  const n = polygon.length;
  for (let i = 0; i < n; i += 1) {
    const current = polygon[i];
    const previous = polygon[(i + n - 1) % n];
    const currentIn = current[1] <= h;
    const previousIn = previous[1] <= h;
    const denom = current[1] - previous[1];
    const t = Math.abs(denom) < 1e-12 ? 0 : (h - previous[1]) / denom;
    if (currentIn) {
      if (!previousIn) {
        out.push([previous[0] + t * (current[0] - previous[0]), h]);
      }
      out.push(current);
    } else if (previousIn) {
      out.push([previous[0] + t * (current[0] - previous[0]), h]);
    }
  }
  return out;
}

function submergedVolume(polygons: Point2[][], du: number, h: number): number {
  let volume = 0;
  for (const polygon of polygons) {
    if (polygon.length < 3) continue;
    volume += polygonProperties(clipBelow(polygon, h)).area * du;
  }
  return volume;
}

export function computeKnCurve(
  stations: StationPolygons,
  targetVolume: number,
  kg: number,
  angles: number[] = KN_ANGLES,
): KnPoint[] {
  const { polygons, du } = stations;
  const results: KnPoint[] = [];

  for (const angleDeg of angles) {
    const phi = (angleDeg * Math.PI) / 180;
    const sin = Math.sin(phi);
    const cos = Math.cos(phi);
    if (Math.abs(sin) < 1e-9) {
      results.push({ angle: angleDeg, kn: 0, gz: 0 });
      continue;
    }

    const rotated = polygons.map((polygon) =>
      polygon.map(([v, y]): Point2 => [v * cos + y * sin, -v * sin + y * cos]),
    );

    let lo = Infinity;
    let hi = -Infinity;
    for (const polygon of rotated) {
      for (const [, y] of polygon) {
        if (y < lo) lo = y;
        if (y > hi) hi = y;
      }
    }
    if (!Number.isFinite(lo)) {
      results.push({ angle: angleDeg, kn: 0, gz: -kg * sin });
      continue;
    }

    for (let iter = 0; iter < 42; iter += 1) {
      const mid = (lo + hi) / 2;
      if (submergedVolume(rotated, du, mid) < targetVolume) lo = mid;
      else hi = mid;
    }
    const h = (lo + hi) / 2;

    let volume = 0;
    let momentV = 0;
    let momentY = 0;
    for (const polygon of rotated) {
      if (polygon.length < 3) continue;
      const props = polygonProperties(clipBelow(polygon, h));
      if (props.area <= 0) continue;
      const dv = props.area * du;
      volume += dv;
      momentV += dv * props.cu;
      momentY += dv * props.cv;
    }

    if (volume <= 1e-9) {
      results.push({ angle: angleDeg, kn: 0, gz: -kg * sin });
      continue;
    }

    const vbPrime = momentV / volume;
    const ybPrime = momentY / volume;
    const vb = vbPrime * cos - ybPrime * sin;
    const yb = vbPrime * sin + ybPrime * cos;
    const kn = vb * cos + yb * sin;
    results.push({ angle: angleDeg, kn, gz: kn - kg * sin });
  }

  return results;
}

export function lcfAt(table: SectionTable, draft: number): number {
  const { sections, centerU } = table;
  let lower = sections[0];
  let upper = sections[sections.length - 1];
  for (let i = 0; i < sections.length - 1; i += 1) {
    if (sections[i].y <= draft && sections[i + 1].y >= draft) {
      lower = sections[i];
      upper = sections[i + 1];
      break;
    }
  }
  const span = upper.y - lower.y;
  const t = span > 1e-9 ? Math.min(Math.max((draft - lower.y) / span, 0), 1) : 0;
  return lower.cu + (upper.cu - lower.cu) * t - centerU;
}

export function hydrostaticRows(
  table: SectionTable,
  kg: number,
  lpp: number,
  beam: number,
  density = 1.025,
): HydrostaticRow[] {
  const rows: HydrostaticRow[] = [];
  const start = Math.max(table.keel + 0.5, 0.5);
  const end = Math.min(table.keel + 13.5, table.deck - 0.3);
  for (let draft = Math.ceil(start * 2) / 2; draft <= end + 1e-9; draft += 0.5) {
    const result = evaluateHydrostatics(table, draft, kg, density);
    if (!result) continue;
    const kmt = result.kb + result.bmt;
    const kml = result.kb + result.bml;
    rows.push({
      draft,
      volume: result.volume,
      displacement: result.displacement,
      waterplaneArea: result.waterplaneArea,
      kb: result.kb,
      bmt: result.bmt,
      bml: result.bml,
      kmt,
      kml,
      lcb: result.lcb,
      lcf: lcfAt(table, draft),
      tpc: result.tpc,
      mtc: (result.displacement * (kml - kg)) / (100 * lpp),
      cb: result.volume / Math.max(lpp * beam * draft, 1e-9),
      cwp: result.waterplaneArea / Math.max(lpp * beam, 1e-9),
    });
  }
  return rows;
}
