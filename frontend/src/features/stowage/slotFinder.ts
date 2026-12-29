import { buriedBy, choosePort } from '../../services/portOrder';
import { BAY_CENTERS, rowsForBay, stackHeight, topContainer, type CargoZone } from '../../services/stowage';
import { landingPlace } from './rules';
import type { StowageState } from './state';

export interface StackSlot { bay: number; row: number; zone: CargoZone }

/** Càng nhỏ càng nên xếp trước: chồng thấp, rồi gần tâm tàu, rồi gần giữa tàu. */
const score = (containers: StowageState['containers'], { bay, row, zone }: StackSlot) =>
  stackHeight(containers, bay, row, zone) * 100 + Math.abs(row - 4.5) * 5 + Math.abs(bay - 3.5);

/**
 * Chồng nên xếp container kế tiếp vào, theo vùng đang chọn; tự động thì xếp hầm trước. Ưu tiên chỗ không đè lên hàng
 * dỡ trước, kể cả phải lên boong; hết chỗ như vậy thì lấy chỗ đè ít nhất. null khi hết chỗ.
 */
export function findSlot(state: StowageState): StackSlot | null {
  const { containers, placement, feet, selectedPort } = state;
  let least: { slot: StackSlot; buried: number } | null = null;
  for (const zone of placement === 'auto' ? (['hold', 'deck'] as const) : [placement]) {
    const slots = BAY_CENTERS.flatMap((_, bay) => {
      const [first, last] = rowsForBay(bay, zone);
      return Array.from({ length: last - first + 1 }, (_, i) => ({ bay, row: first + i, zone }));
    }).flatMap((slot) => {
      if (zone === 'hold' && topContainer(containers, slot.bay, slot.row, 'deck')) return [];
      const place = landingPlace(containers, slot.bay, slot.row, zone, feet);
      return place ? [{ slot, cost: score(containers, slot), buried: buriedBy(containers, place, choosePort(containers, place, selectedPort)).length }] : [];
    });
    if (!slots.length) continue;
    const best = slots.reduce((a, b) => (b.buried - a.buried || b.cost - a.cost) < 0 ? b : a);
    if (!best.buried) return best.slot;
    if (!least || best.buried < least.buried) least = best;
  }
  return least?.slot ?? null;
}

/** Vì sao `findSlot` không tìm được chỗ. */
export const noSlotReason = ({ containers, placement }: Pick<StowageState, 'containers' | 'placement'>): string =>
  placement === 'hold' && containers.some((c) => c.zone === 'deck')
    ? 'Không xếp thêm vào hầm được: hầm đã đầy hoặc bị hàng trên nắp hầm chặn. Dỡ hàng boong của bay trước.'
    : 'Không còn vị trí phù hợp trong vùng đã chọn.';
