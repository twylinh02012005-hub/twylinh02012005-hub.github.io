import {
  overlaps,
  occupies,
  rowsForBay,
  holdBaseTier,
  holdSlotFits,
  topContainer,
  type BayHalf,
  type CargoContainer,
  type CargoZone,
  type PortId,
} from '../../services/stowage';
import { tierCapacity } from '../../services/autoStow';
import type { Place } from '../../services/portOrder';
import { emptyShipBallast, type Lift, type LoadSnapshot, type StowageState } from './state';

// Luật xếp dỡ: chỉ đọc state, không thay đổi gì.

/**
 * Dỡ tới khi tàu hết hàng, theo cảng hay bấm từng ô, thì bơm nước dằn ngay; nếu không tàu nổi quá cao và chân vịt
 * nhô lên mặt nước.
 * Bài học tự hướng dẫn bơm dằn nên không bơm hộ.
 */
export const pumpsWhenEmpty = ({ lift, lessonId }: Pick<StowageState, 'lift' | 'lessonId'>, left: number): boolean =>
  !left && !lessonId && lift?.kind === 'discharge';

/** Trạng thái tải khi cẩu làm xong lượt đang chạy; không có lượt nào thì là trạng thái hiện tại. */
export function afterLift(state: StowageState): LoadSnapshot {
  const { lift, density } = state;
  const now = { tanks: state.tankFills ?? state.ballastFill, density };
  if (lift?.kind !== 'discharge') return { ...now, containers: cargoAfterLoading(state) };
  const leaving = new Set(lift.queue.map((c) => c.id));
  const containers = state.containers.filter((c) => !leaving.has(c.id));
  return { ...now, containers, tanks: pumpsWhenEmpty(state, containers.length) ? emptyShipBallast(state.emptyBallast, state.tankFills).tankFills : now.tanks };
}

/** Lượt cẩu đang dỡ từng container người dùng bấm chọn: bấm thêm ô thì nối vào lượt này. */
export const addingPicks = (lift: Lift | null): boolean => lift?.kind === 'discharge' && !lift.bulk && !lift.viewing;

/** Hàng còn chọn để dỡ được: bỏ những container đã bấm và đang chờ cẩu. */
export const pickableCargo = (state: Pick<StowageState, 'containers' | 'lift'>): CargoContainer[] => {
  if (!state.lift || !addingPicks(state.lift)) return state.containers;
  const picked = new Set(state.lift.queue.map((c) => c.id));
  return state.containers.filter((c) => !picked.has(c.id));
};

export function placementTier(items: CargoContainer[], bay: number, row: number, zone: CargoZone,
  feet: 20 | 40, half: BayHalf): number {
  const [start, end] = rowsForBay(bay, zone);
  if (row < start || row > end) return -1;
  if (zone === 'hold' && items.some(c => c.bay === bay && c.zone === 'deck')) return -1;
  // Trong hầm, chồng hàng bắt đầu ở tầng đáy lọt vỏ tàu (có thể cao hơn 02 ở hai đầu tàu).
  const footprint = feet === 20 ? half : undefined;
  const base = zone === 'hold' ? holdBaseTier(bay, row, footprint) : 0;
  if (base < 0) return -1;
  const top = topContainer(items, bay, row, zone, half);
  const tier = top ? top.tier + 1 : base;
  if (tier >= tierCapacity(bay, zone)) return -1;
  if (zone === 'hold' && !holdSlotFits(bay, row, tier, footprint)) return -1;
  if (feet === 20 && top && top.feet !== 20) return -1;
  if (feet === 40) {
    const otherHalf = half === 'bow' ? 'stern' : 'bow';
    const otherTop = topContainer(items, bay, row, zone, otherHalf);
    if (tier !== (otherTop ? otherTop.tier + 1 : base)) return -1;
    // 40 ft chỉ được đặt khi cả hai điểm đỡ cùng tầng đều hợp lệ (trừ khi tựa đáy hầm).
    const supportTier = tier - 1;
    if (supportTier >= base) {
      const support = items.filter(c => c.bay === bay && c.row === row && c.zone === zone && c.tier === supportTier);
      const bow = support.find(c => occupies(c, 'bow'));
      const stern = support.find(c => occupies(c, 'stern'));
      if (!bow || !stern || (bow.feet === 20) !== (stern.feet === 20)) return -1;
    }
  }
  return tier;
}

/** Chỗ container kế tiếp hạ xuống trong một chồng. Không chỉ định nửa bay thì lấy nửa thấp hơn. null khi không xếp được. */
export function landingPlace(items: CargoContainer[], bay: number, row: number, zone: CargoZone, feet: 20 | 40, side?: BayHalf): Place | null {
  const bow = placementTier(items, bay, row, zone, feet, 'bow');
  const stern = placementTier(items, bay, row, zone, feet, 'stern');
  const half = side ?? (bow < 0 || (stern >= 0 && stern < bow) ? 'stern' : 'bow');
  const tier = half === 'bow' ? bow : stern;
  return tier < 0 ? null : { bay, row, zone, tier, feet, half: feet === 20 ? half : undefined };
}

export function canStack(state: StowageState, bay: number, row: number, zone: CargoZone, half?: BayHalf) {
  const valid = (side: BayHalf) => placementTier(state.containers, bay, row, zone, state.feet, side) >= 0;
  return half ? valid(half) : valid('bow') || (state.feet === 20 && valid('stern'));
}

/**
 * Nắp hầm của một bay đang đóng hay mở. Cẩu còn làm hàng trong hầm thì nắp mở;
 * bay có hàng boong (đã xếp hoặc sắp hạ) thì nắp phải đóng để đỡ hàng; còn lại theo công tắc.
 */
export function hatchClosed(state: Pick<StowageState, 'containers' | 'lift' | 'hatchOpen'>, bay: number): boolean {
  const onDeck = (c: CargoContainer) => c.bay === bay && c.zone === 'deck';
  if (state.containers.some(onDeck)) return true;
  const queue = state.lift?.queue ?? [];
  if (queue.some((c) => c.bay === bay && c.zone === 'hold')) return false;
  return queue.some(onDeck) || !state.hatchOpen;
}

export function topOverall(state: StowageState, bay: number, row: number): CargoContainer | null {
  const deckTop = topContainer(state.containers, bay, row, 'deck');
  const holdTop = topContainer(state.containers, bay, row, 'hold');
  return hatchClosed(state, bay) ? (deckTop ?? holdTop) : (holdTop ?? deckTop);
}

/** Container có thể nhấc ra: trên cùng chồng của nó; hàng trong hầm thì không còn hàng boong phía trên. */
export function isContainerAccessible(state: StowageState, container: CargoContainer): boolean {
  return !state.containers.some(c => c.bay === container.bay && (
    (container.zone === 'hold' && c.zone === 'deck') ||
    (c.zone === container.zone && c.row === container.row && c.tier > container.tier && overlaps(c, container))
  ));
}

/** Hàng trên tàu cộng hàng đang chờ cẩu xếp. Hàng chờ dỡ vẫn nằm trên tàu nên không tính hai lần. */
export function cargoAfterLoading(state: Pick<StowageState, 'containers' | 'lift'>): CargoContainer[] {
  return state.lift?.kind === 'load' ? [...state.containers, ...state.lift.queue] : state.containers;
}

/**
 * Hàng của cảng khác phải nhấc ra mới lấy hết được hàng của `port`: hàng nằm trên trong cùng chồng,
 * và cả hàng boong của bay khi trong hầm có hàng cần dỡ, vì phải mở nắp hầm.
 */
export function rehandledFor(containers: CargoContainer[], port: PortId): CargoContainer[] {
  const lifted = new Set(containers.filter((c) => c.port === port));
  const openBays = new Set([...lifted].filter((c) => c.zone === 'hold').map((c) => c.bay));
  for (const c of containers) if (c.zone === 'deck' && openBays.has(c.bay)) lifted.add(c);
  // Duyệt Set trong lúc thêm: hàng vừa thêm cũng kéo theo hàng nằm trên nó.
  for (const below of lifted) {
    for (const c of containers) {
      if (c.bay === below.bay && c.row === below.row && c.zone === below.zone && c.tier > below.tier && overlaps(c, below)) lifted.add(c);
    }
  }
  return [...lifted].filter((c) => c.port !== port);
}

/**
 * Hàng còn lại "rơi" xuống lấp chỗ trống trong chồng (sau khi dỡ, hàng cảng khác được xếp lại tại chỗ).
 * Trả về null khi container 40 ft không còn tựa đều trên hai nửa bay.
 */
export function settleStacks(remaining: CargoContainer[]): CargoContainer[] | null {
  const settled: CargoContainer[] = [];
  const keyOf = (c: CargoContainer) => `${c.bay}:${c.row}:${c.zone}`;
  const groups = new Map<string, CargoContainer[]>();
  for (const c of remaining) {
    const list = groups.get(keyOf(c)) ?? [];
    list.push(c);
    groups.set(keyOf(c), list);
  }
  for (const list of groups.values()) {
    // Đáy chồng hầm ở hai mạn và hai đầu tàu cao hơn tầng 02.
    const {bay, row, zone} = list[0];
    const base = (side: BayHalf) => zone === 'hold' ? Math.max(0, holdBaseTier(bay, row, side)) : 0;
    const heights = {bow: base('bow'), stern: base('stern')};
    for (const c of list.sort((a,b) => a.tier - b.tier)) {
      const half = c.half ?? 'bow';
      if (c.feet === 20) settled.push({...c, tier: heights[half]++});
      else {
        if (heights.bow !== heights.stern) return null;
        settled.push({...c, tier: heights.bow});
        heights.bow++;
        heights.stern++;
      }
    }
  }
  return settled;
}

/** Hàng của phương án nằm trong vùng đang chọn ở mục Xếp hàng (Tự động, Hầm, Boong). */
export function cargoInPlacement(cargo: CargoContainer[], placement: StowageState['placement']): CargoContainer[] {
  return placement === 'auto' ? cargo : cargo.filter((c) => c.zone === placement);
}
