import { useState } from 'react';
import { niceAxis, steadyAxis, type Axis } from '../services/chartScale';
import { useRunning } from './useCalmStowage';

/** Trục đứng của đồ thị. Trong lúc cẩu làm hàng, trục giữ nguyên chừng nào đường còn vừa, để hình không giật theo từng nhịp. */
export function useSteadyAxis(from: number, to: number): Axis {
  const running = useRunning();
  const [held, setHeld] = useState<Axis | null>(null);
  const axis = running ? steadyAxis(held, from, to) : niceAxis(from, to);
  if (held && held.from === axis.from && held.to === axis.to && held.step === axis.step) return held;
  setHeld(axis);
  return axis;
}
