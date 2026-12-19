import { useDeferredValue, useMemo } from 'react';
import {
  buildSectionTable,
  evaluateHydrostatics,
  type SectionTable,
} from '../services/hydrostatics';
import type { HydrostaticsResult, PointCloudData } from '../types/ship';

export interface HydroParams {
  slices: number;
  draft: number;
  kg: number;
}

export interface HydroState {
  table: SectionTable | null;
  result: HydrostaticsResult | null;
  pending: boolean;
}

/**
 * Tách hai tầng tính toán:
 * 1. Bảng tiết diện chỉ phụ thuộc đám mây điểm + số lát cắt (memo).
 * 2. Tích phân theo mớn nước dùng useDeferredValue để kéo thanh trượt mượt.
 */
export function useHydrostatics(cloud: PointCloudData | null, { slices, draft, kg }: HydroParams): HydroState {
  const positions = cloud?.positions ?? null;

  const table = useMemo(
    () => (positions ? buildSectionTable(positions, { slices }) : null),
    [positions, slices],
  );

  const deferredDraft = useDeferredValue(draft);
  const result = useMemo(
    () => (table ? evaluateHydrostatics(table, deferredDraft, kg) : null),
    [table, deferredDraft, kg],
  );

  return { table, result, pending: deferredDraft !== draft };
}
