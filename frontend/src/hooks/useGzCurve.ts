import { useMemo } from 'react';
import type { GzCurve } from '../services/gzCurve';
import { cargoGzCurve } from '../services/loadingStability';
import { useCalmDossier } from './useCalmStowage';

/** Đường cong GZ của trạng thái tải đang có trên tàu; null khi đường cong KN chưa tính xong. */
export function useGzCurve(): GzCurve | null {
  const { ops, cargoKn } = useCalmDossier();
  return useMemo(() => (ops && cargoKn.length ? cargoGzCurve(cargoKn, ops) : null), [ops, cargoKn]);
}
