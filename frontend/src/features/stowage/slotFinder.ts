import { BAY_CENTERS, rowsForBay, stackHeight, topContainer, type CargoZone } from '../../services/stowage';
import { canStack } from './rules';
import type { StowageState } from './state';

export interface StackSlot { bay: number; row: number; zone: CargoZone }

/** Càng nhỏ càng nên xếp trước: chồng thấp, rồi gần tâm tàu, rồi gần giữa tàu. */
const score = (containers: StowageState['containers'], { bay, row, zone }: StackSlot) =>
  stackHeight(containers, bay, row, zone) * 100 + Math.abs(row - 4.5) * 5 + Math.abs(bay - 3.5);

/** Chồng nên xếp container kế tiếp vào, theo vùng đang chọn; tự động thì xếp hầm trước. null khi hết chỗ. */
export function findSlot(state: StowageState): StackSlot | null {
  const { containers, placement } = state;
  for (const zone of placement === 'auto' ? (['hold', 'deck'] as const) : [placement]) {
    const slots = BAY_CENTERS.flatMap((_, bay) => {
      const [first, last] = rowsForBay(bay, zone);
      return Array.from({ length: last - first + 1 }, (_, i) => ({ bay, row: first + i, zone }));
    }).filter(({ bay, row }) => canStack(state, bay, row, zone) && (zone === 'deck' || !topContainer(containers, bay, row, 'deck')));
    if (slots.length) return slots.reduce((best, slot) => (score(containers, slot) < score(containers, best) ? slot : best));
  }
  return null;
}

/** Vì sao `findSlot` không tìm được chỗ. */
export const noSlotReason = ({ containers, placement }: Pick<StowageState, 'containers' | 'placement'>): string =>
  placement === 'hold' && containers.some((c) => c.zone === 'deck')
    ? 'Không xếp thêm vào hầm được: hầm đã đầy hoặc bị hàng trên nắp hầm chặn. Dỡ hàng boong của bay trước.'
    : 'Không còn vị trí phù hợp trong vùng đã chọn.';
