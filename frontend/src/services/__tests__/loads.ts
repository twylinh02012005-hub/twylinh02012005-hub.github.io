import { occupies, STACK_LIMITS, type CargoContainer } from '../stowage';

/** Các chồng vượt tải cho phép trên một nửa bay: [vùng,bay,hàng,nửa, tải]. */
export function overloaded(containers: CargoContainer[]): [string, number][] {
  const loads = new Map<string, number>();
  for (const c of containers) {
    for (const half of ['bow', 'stern'] as const) {
      if (!occupies(c, half)) continue;
      const key = [c.zone, c.bay, c.row, half].join();
      loads.set(key, (loads.get(key) ?? 0) + c.weight / (c.feet === 20 ? 1 : 2));
    }
  }
  return [...loads].filter(([key, t]) => t > STACK_LIMITS[key.split(',')[0] as 'hold' | 'deck'] + 1e-6);
}
