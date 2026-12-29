import { randomCargoWeight, type BayHalf, type CargoContainer, type CargoZone } from '../../services/stowage';
import { addingPicks, cargoAfterLoading, isContainerAccessible, pickableCargo, placementTier } from './rules';
import type { PlanMode, StowageState } from './state';

/** Một ô trên sơ đồ mặt cắt bay. */
export interface BaySlot { bay: number; half: BayHalf; row: number; zone: CargoZone; tier: number }
export type BayAction = PlanMode | 'select';

/** Việc cần làm khi bấm một ô: thao tác, hoặc câu giải thích vì sao không làm được. */
export type BayPress =
  | { type: 'none' }
  | { type: 'refuse'; reason: string }
  /** `then`: việc làm tiếp với container vừa chọn. */
  | { type: 'select'; id: number; then: { type: 'none' } | { type: 'refuse'; reason: string } | { type: 'discharge' } }
  | { type: 'move'; id: number }
  | { type: 'load'; weight?: number };

const refuse = (reason: string) => ({ type: 'refuse', reason }) as const;
const NONE = { type: 'none' } as const;

/** Luật bấm ô trên sơ đồ bay. `item`: container đang vẽ ở ô đó, kể cả hàng chờ cẩu. */
export function pressBaySlot(state: StowageState, action: BayAction, { bay, half, row, zone, tier }: BaySlot, item?: CargoContainer): BayPress {
  if (item) {
    if (state.lift?.queue.some((c) => c.id === item.id)) return refuse('Ô này đang chờ cẩu.');
    return {
      type: 'select',
      id: item.id,
      then: action !== 'remove' ? NONE
        : state.lift && !addingPicks(state.lift) ? refuse('Chờ cẩu hoàn tất trước khi dỡ.')
          : !isContainerAccessible({ ...state, containers: pickableCargo(state) }, item) ? refuse('Dỡ hàng phía trên hoặc trên nắp hầm trước.')
            : { type: 'discharge' },
    };
  }
  if (action === 'select' || action === 'remove') return NONE;
  const planned = cargoAfterLoading(state).filter((c) => c.bay === bay);
  if (action === 'move') {
    const selected = state.containers.find((c) => c.id === state.selectedId);
    if (!selected) return refuse('Chọn container cần di chuyển trước.');
    if (state.lift || !isContainerAccessible(state, selected)) return refuse('Chưa thể nhấc container này.');
    if (selected.zone !== zone) return refuse('Chọn ô đích cùng vùng boong hoặc hầm.');
    if (placementTier(planned.filter((c) => c.id !== selected.id), bay, row, zone, selected.feet ?? 40, half) !== tier) {
      return refuse('Chọn ô ngay trên đỉnh chồng có đủ diện tích đỡ.');
    }
    return { type: 'move', id: selected.id };
  }
  const { placement, feet } = state;
  if (placement !== 'auto' && placement !== zone) {
    return refuse(`Đang chọn xếp vào ${placement === 'hold' ? 'hầm' : 'boong'}. Bấm ô trong ${placement === 'hold' ? 'hầm' : 'vùng boong'}, hoặc chọn Tự động.`);
  }
  if (zone === 'hold' && planned.some((c) => c.zone === 'deck')) return refuse('Dỡ hàng trên nắp hầm của bay này trước.');
  if (placementTier(planned, bay, row, zone, feet, half) !== tier) {
    return refuse(feet === 40 ? 'Cần hai nửa bay trống cùng tầng và có đủ hàng đỡ bên dưới.' : 'Chọn tầng trống thấp nhất. Không đặt 20 ft lên 40 ft.');
  }
  return { type: 'load', weight: state.randomWeight ? randomCargoWeight() : undefined };
}
