import type { KnRow } from '../types/ship';
import type { SectionTable } from './hydrostatics';
import { draftForVolume } from './loadingStability';
import { computeKnCurve, type StationPolygons } from './stabilityCurves';

export const KN_TABLE_ANGLES = [10, 20, 30, 40, 50, 60, 70, 80];
/** Từ gần tàu không (6.200 t) tới quá mớn thiết kế (khoảng 25.500 t). */
export const KN_TABLE_DISPLACEMENTS = Array.from({ length: 11 }, (_, i) => 7000 + i * 2000);

/** Bảng KN của tàu đang mô phỏng, cùng cách tính với đường cong GZ. */
export function buildKnTable(table: SectionTable, stations: StationPolygons, density: number): KnRow[] {
  return KN_TABLE_DISPLACEMENTS.map((displacement) => ({
    displacement,
    draft: draftForVolume(table, displacement / density),
    kn: computeKnCurve(stations, displacement / density, 0, KN_TABLE_ANGLES).map((point) => point.kn),
  }));
}
