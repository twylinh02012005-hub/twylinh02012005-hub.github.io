import { FEEDER_DEPTH } from './shipConstants';
import { cargoZ, HOLD_TANK_TOP_Y, occupies, planColor, rowsForTier, TIER_PITCH, type BayHalf, type CargoContainer } from './stowage';

export const PROFILE_SCALE_X = 1.58;  // px trên mỗi mét dọc tàu
export const PROFILE_SCALE_Y = 3;     // chiều cao vẽ phóng gần gấp đôi cho dễ nhìn
const KEEL_Y = 108;
const DECK_BASE = FEEDER_DEPTH + 1.65; // đáy hàng boong: mặt nắp hầm
const HALVES: BayHalf[] = ['bow', 'stern'];
export const profileX = (z: number) => 6 + (z + 74) * PROFILE_SCALE_X;
export const profileY = (height: number) => KEEL_Y - height * PROFILE_SCALE_Y;

/** Đường bao thân tàu: boong, bậc boong mũi, mũi đứng, ki rồi vòm lái, theo dáng vỏ của bản bố trí chung. */
const HULL_SEGMENTS: [command: string, ...points: [z: number, height: number][]][] = [
  ['M', [-75, 14.9]], ['L', [-62, 14.7]], ['L', [-45, 14.15]], ['L', [-36, 14]], ['L', [62.1, 14]], ['L', [62.1, 17.7]], ['Q', [69, 17.8], [75, 18.6]],
  ['L', [75, 5.5]], ['Q', [75, 0], [69, 0]], ['L', [-62.1, 0]], ['C', [-66, 0], [-69, 7.6], [-73.5, 7.6]], ['L', [-75, 7.6]],
];
export const PROFILE_HULL = `${HULL_SEGMENTS.map(([command, ...points]) =>
  command + points.map(([z, height]) => `${profileX(z).toFixed(1)} ${profileY(height).toFixed(1)}`).join(' ')).join('')}Z`;

/** Một ô trên hình nhìn ngang: nửa bay × tầng. */
export interface ProfileCell { key: number; x: number; y: number; loaded: number; waiting: number; room: number; color: string }

type Slot = Pick<ProfileCell, 'key' | 'x' | 'y' | 'room'>;
// Vị trí và sức chứa của ô chỉ phụ thuộc hình dáng tàu, nên tính một lần.
const slots = new Map<number, Slot>();
function slotAt({ bay, zone, tier }: CargoContainer, half: BayHalf): Slot {
  const key = tier * 64 + bay * 4 + (zone === 'deck' ? 2 : 0) + (half === 'bow' ? 1 : 0);
  let slot = slots.get(key);
  if (!slot) {
    const [first, last] = rowsForTier(bay, zone, tier, half);
    const base = zone === 'deck' ? DECK_BASE : HOLD_TANK_TOP_Y;
    slot = { key, room: Math.max(1, last - first + 1), x: profileX(cargoZ({ bay, feet: 20, half }) - 3.05), y: profileY(base + (tier + 1) * TIER_PITCH) };
    slots.set(key, slot);
  }
  return slot;
}

/** Gộp container theo ô nhìn ngang (nửa bay × tầng): bao nhiêu hàng đã xếp, bao nhiêu còn chờ cẩu. */
export function profileCells(containers: CargoContainer[], waiting: CargoContainer[], colorBy: 'port' | 'weight'): ProfileCell[] {
  const cells = new Map<number, ProfileCell>();
  const add = (c: CargoContainer, kind: 'loaded' | 'waiting') => {
    for (const half of HALVES) {
      if (!occupies(c, half)) continue;
      const slot = slotAt(c, half);
      let cell = cells.get(slot.key);
      if (!cell) {
        cell = { ...slot, loaded: 0, waiting: 0, color: '' };
        cells.set(slot.key, cell);
      }
      cell[kind] += 1;
      if (kind === 'loaded') cell.color = planColor(c, colorBy);
    }
  };
  containers.forEach((c) => add(c, 'loaded'));
  waiting.forEach((c) => add(c, 'waiting'));
  return [...cells.values()];
}

interface Working {
  containers: CargoContainer[];
  lift: { done: CargoContainer[]; queue: CargoContainer[]; kind: 'load' | 'discharge' } | null;
}

/** Các bay cẩu đang làm: nơi vừa đặt vài container cuối, hoặc nơi sắp dỡ. */
export function workingBays({ lift }: Working): number[] {
  if (!lift || !lift.queue.length) return [];
  const recent = lift.kind === 'load' && lift.done.length ? lift.done.slice(-4) : lift.queue.slice(0, 2);
  return [...new Set(recent.map((c) => c.bay))].sort((a, b) => b - a);
}
