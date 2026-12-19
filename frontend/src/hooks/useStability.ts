import { useMemo } from 'react';
import type { HydrostaticsResult } from '../types/ship';

export type StabilityStatus = 'unknown' | 'positive' | 'marginal' | 'negative';

export interface StabilityState {
  gm: number | null;
  status: StabilityStatus;
  /** GZ xấp xỉ theo lý thuyết thành đứng (wall-sided) tại 10°. */
  gz10: number | null;
}

export function useStability(result: HydrostaticsResult | null): StabilityState {
  return useMemo(() => {
    if (!result) return { gm: null, status: 'unknown', gz10: null };
    const { gm, bmt } = result;
    const status: StabilityStatus = gm > 0.5 ? 'positive' : gm > 0 ? 'marginal' : 'negative';
    const phi = (10 * Math.PI) / 180;
    const gz10 = (gm + 0.5 * bmt * Math.tan(phi) ** 2) * Math.sin(phi);
    return { gm, status, gz10 };
  }, [result]);
}
