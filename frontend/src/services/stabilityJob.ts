import type { KnPoint, KnRow } from '../types/ship';
import type { SectionTable } from './hydrostatics';
import { buildKnTable } from './knTable';
import { computeKnCurve, type StationPolygons } from './stabilityCurves';

/** Hình dáng vỏ tàu; chỉ gửi lại khi đám mây điểm hoặc số lát cắt đổi. */
export interface StabilitySetup {
  table: SectionTable;
  stations: StationPolygons;
}

export type StabilityRequest =
  | { kind: 'curve'; volume: number; kg: number }
  | { kind: 'table'; density: number };

export interface StabilityReply {
  id: number;
  result: KnPoint[] | KnRow[];
}

/** Dùng chung cho Worker và cho lúc phải tính trên luồng chính. */
export function answer({ table, stations }: StabilitySetup, request: StabilityRequest): StabilityReply['result'] {
  return request.kind === 'curve'
    ? computeKnCurve(stations, request.volume, request.kg)
    : buildKnTable(table, stations, request.density);
}
