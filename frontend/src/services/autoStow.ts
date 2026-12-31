import { clamp, mulberry32 } from '../utils/math';
import { MAX_GROSS, TARE } from './containerWeight';
import {
  BAY_CENTERS,
  BAY_TIER_CAPS,
  LPP,
  MAX_HOLD_TIERS,
  PORTS,
  ROWS,
  STACK_LIMITS,
  displayBayNumber,
  cargoZ,
  holdColumn,
  overlaps,
  displayRowNumber,
  rowCenterX,
  rowsForBay,
  holdTierCapacity,
  holdSlotFits,
  tierLabel,
  type BayHalf,
  type CargoContainer,
  type CargoZone,
  type PortId,
} from './stowage';

/* ------------------------------------------------------------------------ */
/*  Mã vị trí container BBRRTT (ISO 9711)                                   */
/* ------------------------------------------------------------------------ */

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** BB: bay 40 ft (số chẵn 02…30, tính từ mũi). */
export const bayCode = (bay: number): string => pad2(displayBayNumber(bay));
/** RR: hàng ngang — 01, 03, 05… mạn phải; 02, 04, 06… mạn trái (tính từ tâm). */
export const rowCode = (row: number): string => pad2(displayRowNumber(row));
/** TT: tầng — trong hầm 02, 04, 06…; trên boong 82, 84, 86… */
export const tierCode = (zone: CargoZone, tier: number): string => tierLabel(zone, tier);

type Slot = Pick<CargoContainer, 'bay' | 'row' | 'zone' | 'tier' | 'feet' | 'half'>;
export function slotBay(c: Pick<Slot, 'bay' | 'feet' | 'half'>) {
  return c.feet === 20 ? pad2(displayBayNumber(c.bay) + (c.half === 'stern' ? 1 : -1)) : bayCode(c.bay);
}
export function positionCode(c: Slot): string {
  return `${slotBay(c)}${rowCode(c.row)}${tierCode(c.zone, c.tier)}`;
}

/** Dạng có khoảng trắng để dễ đọc: "06 04 84". */
export function positionCodeSpaced(c: Slot): string {
  return `${slotBay(c)} ${rowCode(c.row)} ${tierCode(c.zone, c.tier)}`;
}

export function sideName(row: number): string {
  return rowCenterX(row) > 0 ? 'mạn phải' : 'mạn trái';
}

export function dischargeOrder(port: PortId): number {
  return PORTS.find((p) => p.id === port)?.dischargeOrder ?? 99;
}

/** Số tầng tối đa cho phép ở mỗi bay/vùng. */
export function tierCapacity(bay: number, zone: CargoZone): number {
  if (zone === 'hold') return holdTierCapacity(bay);
  return BAY_TIER_CAPS[bay] ?? 0;
}

/**
 * Một chồng hàng của thuật toán xếp tự động.
 * - forty: mỗi tầng một container 40 ft.
 * - pair:  mỗi tầng hai container 20 ft khác nhau (nửa mũi và nửa lái).
 * - half:  hầm ở đầu tàu có hai nửa bay khác tầng đáy, mỗi nửa là một chồng 20 ft riêng.
 */
interface Stack {
  bay: number;
  row: number;
  zone: CargoZone;
  kind: 'forty' | 'pair' | 'half';
  half?: BayHalf;
  base: number;
  /** Tầng cao nhất dùng được. */
  top: number;
}

/** Các chồng hợp lệ của tàu; cỡ 20/40 ft xen kẽ theo bay và hàng, giữ nguyên trong cả chồng. */
function stowStacks(clearView = false): Stack[] {
  const stacks: Stack[] = [];
  for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
    for (const zone of ['hold', 'deck'] as const) {
      const [first, last] = rowsForBay(bay, zone);
      for (let row = first; row <= last; row += 1) {
        const column = zone === 'hold' ? holdColumn(bay, row) : ([0, (clearView ? CLEAR_VIEW_TIERS[bay] : tierCapacity(bay, zone)) - 1] as const);
        if (column) {
          const kind = (bay + row + (zone === 'deck' ? 1 : 0)) % 2 === 0 ? 'pair' : 'forty';
          stacks.push({ bay, row, zone, kind, base: column[0], top: column[1] });
          continue;
        }
        for (const half of ['bow', 'stern'] as const) {
          const side = holdColumn(bay, row, half);
          if (side) stacks.push({ bay, row, zone, kind: 'half', half, base: side[0], top: side[1] });
        }
      }
    }
  }
  return stacks;
}

const stackCapacity = (stack: Stack): number => (stack.top - stack.base + 1) * (stack.kind === 'pair' ? 2 : 1);

/** Số container vừa đủ lấp kín các tầng `tiers`, có thể giới hạn theo bay và hàng. */
export function levelCapacity(zone: CargoZone, tiers: number[], include: (bay: number, row: number) => boolean = () => true): number {
  return stowStacks()
    .filter((s) => s.zone === zone && include(s.bay, s.row))
    .reduce((sum, s) => sum + tiers.filter((t) => t >= s.base && t <= s.top).length * (s.kind === 'pair' ? 2 : 1), 0);
}

/** Số container xếp tự động tối đa (ô 20 ft chứa hai container). `clearView`: chỉ tính tầng boong không che tầm nhìn. */
export function containerCapacity(clearView = false): number {
  return stowStacks(clearView).reduce((sum, stack) => sum + stackCapacity(stack), 0);
}

/** Số vị trí 20 ft hợp lệ trên cả hai mặt cắt, tính theo sơ đồ hiện tại. */
export function bayPlanCapacityTeu(): number {
  let total = 0;
  for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
    const [first, last] = rowsForBay(bay, 'deck');
    total += Math.max(0, last - first + 1) * tierCapacity(bay, 'deck') * 2;
    for (const half of ['bow', 'stern'] as const) {
      for (let row = 0; row < ROWS; row += 1) {
        for (let tier = 0; tier < tierCapacity(bay, 'hold'); tier += 1) {
          if (holdSlotFits(bay, row, tier, half)) total += 1;
        }
      }
    }
  }
  return total;
}

/* ------------------------------------------------------------------------ */
/*  Danh sách hàng & sinh khối lượng                                        */
/* ------------------------------------------------------------------------ */

export interface Booking {
  port: PortId;
  count: number;
  minWeight: number;
  maxWeight: number;
}

/** Khối lượng một container trong danh sách hàng (t). Cỡ 20 hay 40 ft do lúc xếp quyết định nên lấy dải rộng hơn. */
export const BOOKING_WEIGHT = { min: TARE[20], max: MAX_GROSS };

/** Đưa số nhập về khoảng hợp lệ. Khối lượng nhỏ nhất lớn hơn lớn nhất thì giữ nguyên để giao diện báo lỗi. */
export function cleanBooking(booking: Booking): Booking {
  const weight = (value: number) => clamp(Number.isFinite(value) ? value : BOOKING_WEIGHT.min, BOOKING_WEIGHT.min, BOOKING_WEIGHT.max);
  return {
    ...booking,
    count: clamp(Math.round(booking.count) || 0, 0, bayPlanCapacityTeu()),
    minWeight: weight(booking.minWeight),
    maxWeight: weight(booking.maxWeight),
  };
}

export interface CargoItem {
  port: PortId;
  weight: number;
}

export function generateCargo(bookings: Booking[], seed = 7): CargoItem[] {
  const random = mulberry32(seed);
  const items: CargoItem[] = [];
  for (const booking of bookings) {
    const lo = Math.min(booking.minWeight, booking.maxWeight);
    const hi = Math.max(booking.minWeight, booking.maxWeight);
    for (let i = 0; i < booking.count; i += 1) {
      items.push({ port: booking.port, weight: Math.round((lo + random() * (hi - lo)) * 10) / 10 });
    }
  }
  return items;
}

/* ------------------------------------------------------------------------ */
/*  Thuật toán xếp hàng tự động                                             */
/* ------------------------------------------------------------------------ */

/**
 * - port-tier: cảng dỡ sau nằm dưới, cùng cảng thì nặng dưới nhẹ trên. Nút Xếp hàng tự động dùng cách này.
 * - port-deck: hàng của cảng dỡ đầu tiên lên boong, tầng boong trên lấp từ lái để giữ tầm nhìn.
 * - port-bay: mỗi cảng một khu bay.
 */
export type StowStrategy = 'port-tier' | 'port-deck' | 'port-bay';

/** Số tầng boong từ Bay 30 đến Bay 02 vẫn giữ được tầm nhìn buồng lái ở các mớn thường gặp. */
const CLEAR_VIEW_TIERS = [3, 3, 3, 2, 2, 2, 2, 1];

export interface AutoStowOptions {
  strategy: StowStrategy;
  /** Chỉ xếp vào hầm hoặc chỉ lên boong. Bỏ trống: dùng cả hai. */
  zone?: CargoZone;
  /** Không xếp quá tầm nhìn buồng lái và không để chồng nào vượt STACK_LIMITS; phần dư tính là chưa xếp. */
  withinLimits?: boolean;
  /** LCG mục tiêu tính từ AP (≈ LCB để tàu cân bằng dọc). */
  targetLcg?: number;
  /** Trọng lượng và mômen dọc của phần không phải hàng (tàu không + dằn + tiêu hao). */
  baseWeight?: number;
  baseMomentL?: number;
  /** Chỉ để ước lượng: bỏ bước đổi chỗ khối lượng, vốn chiếm gần hết thời gian tính. */
  rough?: boolean;
}

export interface AutoStowResult {
  containers: CargoContainer[];
  unplaced: number;
}

interface Level {
  zone: CargoZone;
  tier: number;
}

const LEVELS: Level[] = [
  ...Array.from({ length: MAX_HOLD_TIERS }, (_, tier) => ({ zone: 'hold' as const, tier })),
  ...Array.from({ length: 5 }, (_, tier) => ({ zone: 'deck' as const, tier })),
];

/** LCB của tàu mẫu gần như không đổi (≈ 66,4 m từ AP) trong dải mớn 6–10 m. */
export const DEFAULT_TARGET_LCG = 66.4;

function sortCargo(items: CargoItem[]): CargoItem[] {
  // Cảng dỡ sau lên trước (nằm dưới), cùng cảng thì nặng trước.
  return [...items].sort(
    (a, b) => dischargeOrder(b.port) - dischargeOrder(a.port) || b.weight - a.weight,
  );
}

/**
 * Chia khu bay theo cảng (chiến lược port-bay): dùng hết chiều dài tàu theo tỷ lệ số hàng,
 * mỗi khu đủ chỗ cho cảng của nó.
 */
function bayOwners(items: CargoItem[], stacks: Stack[]): Map<number, PortId> {
  const owners = new Map<number, PortId>();
  const ports = [...new Set(items.map((i) => i.port))].sort((a, b) => dischargeOrder(a) - dischargeOrder(b));
  const capacity = BAY_CENTERS.map((_, bay) =>
    stacks.filter((s) => s.bay === bay).reduce((sum, s) => sum + stackCapacity(s), 0));
  const total = capacity.reduce((sum, c) => sum + c, 0);
  let bay = 0;
  let used = 0;
  let requested = 0;
  for (const port of ports) {
    const need = items.filter((i) => i.port === port).length;
    requested += need;
    const share = (requested / items.length) * total;
    let cap = 0;
    while (bay < BAY_CENTERS.length && (cap < need || used + capacity[bay] / 2 < share)) {
      cap += capacity[bay];
      used += capacity[bay];
      owners.set(bay, port);
      bay += 1;
    }
  }
  return owners;
}

const SWAP_TRIES = 250_000;

/**
 * Đổi chỗ các container cùng cảng (hai ô giữ nguyên, chỉ đổi khối lượng) để bớt hàng nặng nằm trên hàng nhẹ,
 * đưa hàng nặng xuống thấp và giữ tàu cân bằng. Không chồng nào vượt STACK_LIMITS sau khi đổi.
 * `offL`, `offT`: mômen dọc quanh LCG mục tiêu và mômen ngang hiện có (t·m).
 */
function settleWeights(containers: CargoContainer[], offL: number, offT: number, target: number): void {
  const random = mulberry32(17);
  const count = containers.length;
  const weight = containers.map((c) => c.weight);
  const armL = containers.map((c) => cargoZ(c) + LPP / 2 - target);
  const armT = containers.map((c) => rowCenterX(c.row));
  const height = containers.map((c) => c.tier + (c.zone === 'deck' ? MAX_HOLD_TIERS : 0));
  const key = (c: CargoContainer, tier: number) => [c.zone, c.bay, c.row, c.half ?? '', tier].join();
  const at = new Map(containers.map((c, i) => [key(c, c.tier), i]));
  const below = containers.map((c) => at.get(key(c, c.tier - 1)) ?? -1);
  const above = containers.map((c) => at.get(key(c, c.tier + 1)) ?? -1);
  // Mỗi chồng 40 ft chia đều tải cho hai nửa bay, nên giới hạn tính trên tổng khối lượng gấp đôi.
  const stackIds = new Map<string, number>();
  const stack = containers.map((c) => {
    const id = key(c, 0);
    if (!stackIds.has(id)) stackIds.set(id, stackIds.size);
    return stackIds.get(id)!;
  });
  const limit = containers.map((c) => STACK_LIMITS[c.zone] * (c.feet === 20 ? 1 : 2));
  const loads = new Array<number>(stackIds.size).fill(0);
  weight.forEach((w, i) => { loads[stack[i]] += w; });
  const samePort = new Map<PortId, number[]>();
  containers.forEach((c, i) => samePort.set(c.port, [...(samePort.get(c.port) ?? []), i]));

  const over = (upper: number, lower: number) => (upper < 0 || lower < 0 ? 0 : Math.max(0, weight[upper] - weight[lower]));
  const inverted = (i: number) => over(i, below[i]) + over(above[i], i);
  // 300 t·m dọc hoặc 30 t·m ngang được coi nặng ngang với 1 t chênh lệch nặng trên nhẹ.
  const imbalance = (l: number, t: number) => Math.abs(l) / 300 + Math.abs(t) / 30;
  for (let n = 0; n < SWAP_TRIES && count > 1; n += 1) {
    const i = Math.floor(random() * count);
    const peers = samePort.get(containers[i].port)!;
    const j = peers[Math.floor(random() * peers.length)];
    const d = weight[j] - weight[i];
    if (!d) continue;
    if (stack[i] !== stack[j] && (loads[stack[i]] + d > limit[i] || loads[stack[j]] - d > limit[j])) continue;
    const nextL = offL + d * (armL[i] - armL[j]);
    const nextT = offT + d * (armT[i] - armT[j]);
    const before = inverted(i) + inverted(j);
    weight[i] += d;
    weight[j] -= d;
    const change = inverted(i) + inverted(j) - before + imbalance(nextL, nextT) - imbalance(offL, offT) + 0.02 * d * (height[i] - height[j]);
    if (change < -1e-6) {
      loads[stack[i]] += d;
      loads[stack[j]] -= d;
      offL = nextL;
      offT = nextT;
    } else {
      weight[i] -= d;
      weight[j] += d;
    }
  }
  // Làm tròn lại 0,1 t vì phép cộng trừ dấu phẩy động để lại sai số rất nhỏ.
  containers.forEach((c, i) => { c.weight = Math.round(weight[i] * 10) / 10; });
}

/**
 * Xếp hàng theo từng "lớp" từ dưới lên (hầm tầng 02 → 10, rồi boong 82 → 90).
 * Mỗi lượt chọn ô trống trong lớp hiện tại có hàm chi phí nhỏ nhất:
 *   J = |ΣM_y|/(W·B/2) + |LCG − LCG*|/(L/2)
 * trong đó ΣM_y = Σw·y là mômen ngang, LCG* là LCG mục tiêu.
 * Ô 40 ft nhận một container, ô 20 ft nhận hai container kế tiếp trong danh sách. Mỗi mục
 * của danh sách tạo đúng một container: containers.length + unplaced = items.length.
 */
export function autoStow(items: CargoItem[], options: AutoStowOptions): AutoStowResult {
  const queue = sortCargo(items);
  // port-deck: cảng dỡ đầu tiên bắt đầu từ boong, chỉ xuống hầm khi boong hết chỗ.
  const ports = [...new Set(items.map((i) => i.port))].sort((a, b) => dischargeOrder(a) - dischargeOrder(b));
  const deckPort = options.strategy === 'port-deck' && ports.length > 1 ? ports[0] : null;
  const target = options.targetLcg ?? DEFAULT_TARGET_LCG;
  let weight = options.baseWeight ?? 0;
  let momentL = options.baseMomentL ?? weight * target;
  let momentT = 0;

  const stacks = stowStacks(options.withinLimits).filter((s) => !options.zone || s.zone === options.zone);
  const owners = options.strategy === 'port-bay' ? bayOwners(queue, stacks) : null;
  /** Tầng trống kế tiếp của từng chồng. */
  const next = new Map(stacks.map((stack) => [stack, stack.base]));
  /** Tải hiện có trên hai nửa bay của từng chồng (t). */
  const stacked = new Map(stacks.map((stack) => [stack, [0, 0]]));
  const containers: CargoContainer[] = [];
  /** Tải mỗi nửa bay của chồng sau khi thêm `own`. */
  const halfLoads = (stack: Stack, own: CargoItem[]) => stacked.get(stack)!.map((t, half) =>
    t + (stack.kind === 'forty' ? own[0].weight / 2 : own[half]?.weight ?? 0));

  /** Ô tốt nhất cho `load` trong lớp; `load` có 2 container khi đặt vào ô 20 ft đôi. */
  const findBest = (level: Level, kinds: Stack['kind'][], load: CargoItem[]) => {
    let best: { stack: Stack; load: CargoItem[]; cost: number } | null = null;
    for (const stack of stacks) {
      if (stack.zone !== level.zone || !kinds.includes(stack.kind)) continue;
      if (next.get(stack) !== level.tier || level.tier > stack.top) continue;
      const owner = owners?.get(stack.bay);
      if (owner !== undefined && owner !== load[0].port) continue;
      const own = stack.kind === 'pair' ? load : load.slice(0, 1);
      if (options.withinLimits && Math.max(...halfLoads(stack, own)) > STACK_LIMITS[stack.zone]) continue;
      const w = own.reduce((sum, item) => sum + item.weight, 0);
      const x = cargoZ({ bay: stack.bay, feet: stack.kind === 'half' ? 20 : 40, half: stack.half }) + LPP / 2;
      const total = weight + w;
      const cost = Math.abs(momentT + w * rowCenterX(stack.row)) / (total * 12.5)
        + Math.abs((momentL + w * x) / total - target) / (LPP / 2)
        // port-deck: tầng boong thứ hai trở lên lấp từ lái về mũi để không che tầm nhìn buồng lái.
        + (deckPort && level.zone === 'deck' && level.tier > 0 ? stack.bay * 10 : 0);
      if (!best || cost < best.cost - 1e-12) best = { stack, load: own, cost };
    }
    return best;
  };

  const place = (stack: Stack, load: CargoItem[], tier: number) => {
    stacked.set(stack, halfLoads(stack, load));
    load.forEach((item, index) => {
      const half = stack.kind === 'forty' ? undefined : stack.half ?? (index === 0 ? 'bow' : 'stern');
      const { bay, row, zone } = stack;
      const feet = half ? 20 : 40;
      containers.push({ id: 0, bay, row, tier, zone, port: item.port, weight: item.weight, shade: 0, feet, half });
      weight += item.weight;
      momentL += item.weight * (cargoZ({ bay, feet, half }) + LPP / 2);
      momentT += item.weight * rowCenterX(row);
    });
    next.set(stack, tier + 1);
  };

  const deckFirst = [...LEVELS.filter((l) => l.zone === 'deck'), ...LEVELS.filter((l) => l.zone === 'hold')];
  const levelIndex = { main: 0, deck: 0 };
  let unplaced = 0;
  for (let i = 0; i < queue.length;) {
    const item = queue[i];
    const mate = queue[i + 1];
    const paired = !!mate && mate.port === item.port;
    const load = paired ? [item, mate] : [item];
    const kinds: Stack['kind'][] = paired ? ['forty', 'pair', 'half'] : ['forty', 'half'];
    const group = item.port === deckPort ? 'deck' : 'main';
    const levels = group === 'deck' ? deckFirst : LEVELS;
    let count = 0;
    for (let li = levelIndex[group]; li < levels.length && !count; li += 1) {
      const best = findBest(levels[li], kinds, load);
      if (!best) continue;
      place(best.stack, best.load, levels[li].tier);
      count = best.load.length;
      // Chỉ tiến lên lớp mới khi lớp hiện tại hết chỗ (giữ trọng tâm thấp).
      if (paired && !owners) levelIndex[group] = li;
    }
    // Container 20 ft lẻ: đặt vào nửa mũi rồi khóa chồng, vì nửa lái không còn mặt đỡ.
    for (let li = levelIndex[group]; li < levels.length && !count; li += 1) {
      const best = findBest(levels[li], ['pair'], [item]);
      if (!best) continue;
      place(best.stack, [item], levels[li].tier);
      next.set(best.stack, Number.POSITIVE_INFINITY);
      count = 1;
    }
    if (!count) unplaced += 1;
    i += Math.max(count, 1);
  }

  if (options.withinLimits && !options.rough) settleWeights(containers, momentL - weight * target, momentT, target);

  // Thứ tự thao tác: bay (từ mũi) → row → zone/tier (từ dưới lên), khớp cách
  // đọc sơ đồ bay BBRRTT và trình tự cẩu trong mô phỏng tham khảo.
  const zoneOrder = (zone: CargoZone): number => (zone === 'hold' ? 0 : 1);
  containers.sort(
    (a, b) =>
      a.bay - b.bay ||
      a.row - b.row ||
      zoneOrder(a.zone) - zoneOrder(b.zone) ||
      a.tier - b.tier ||
      Number(a.half === 'stern') - Number(b.half === 'stern'),
  );
  containers.forEach((container, index) => {
    container.id = index + 1;
    container.shade = container.id % 4;
  });
  return { containers, unplaced };
}

/* ------------------------------------------------------------------------ */
/*  Kiểm tra hàng bị đè (overstow)                                          */
/* ------------------------------------------------------------------------ */

/**
 * Container bị đè khi phải nhấc hàng của cảng dỡ SAU nó ra mới lấy được: hàng nằm trên trong
 * cùng chồng, hoặc hàng boong bất kỳ của bay khi container nằm trong hầm (phải mở nắp hầm).
 */
export function overstowed(containers: CargoContainer[]): CargoContainer[] {
  const lastOnDeck = new Map<number, number>();
  for (const c of containers) {
    if (c.zone === 'deck') lastOnDeck.set(c.bay, Math.max(lastOnDeck.get(c.bay) ?? 0, dischargeOrder(c.port)));
  }
  const stacks = new Map<string, CargoContainer[]>();
  for (const c of containers) {
    const k = `${c.zone}:${c.bay}:${c.row}`;
    const list = stacks.get(k) ?? [];
    list.push(c);
    stacks.set(k, list);
  }
  const result: CargoContainer[] = [];
  for (const list of stacks.values()) {
    for (const c of list) {
      const order = dischargeOrder(c.port);
      const blocked = (c.zone === 'hold' && (lastOnDeck.get(c.bay) ?? 0) > order)
        || list.some((other) => overlaps(c, other) && other.tier > c.tier && dischargeOrder(other.port) > order);
      if (blocked) result.push(c);
    }
  }
  return result;
}

/** Container nặng hơn nằm trên container nhẹ hơn trong cùng chồng (vi phạm "nặng dưới nhẹ trên"). */
export function heavyOverLight(containers: CargoContainer[]): number {
  let count = 0;
  for (const c of containers) {
    const below = containers.find(
      (o) => o.bay === c.bay && o.row === c.row && o.zone === c.zone && o.tier === c.tier - 1 && overlaps(c, o),
    );
    if (below && c.weight > below.weight + 0.05) count += 1;
  }
  return count;
}

/** Khối lượng trung bình mỗi TEU trên boong và trong hầm (t), null nếu một trong hai vùng trống. */
export function meanTeuWeight(containers: CargoContainer[]): Record<CargoZone, number> | null {
  const mean = (zone: CargoZone) => {
    const items = containers.filter((c) => c.zone === zone);
    return items.reduce((s, c) => s + c.weight, 0) / items.reduce((n, c) => n + (c.feet === 20 ? 1 : 2), 0);
  };
  const result = { hold: mean('hold'), deck: mean('deck') };
  return Number.isFinite(result.hold) && Number.isFinite(result.deck) ? result : null;
}

/** Các bay có hàng trên boong trong khi hầm bên dưới trống. */
export function deckOverEmptyHold(containers: CargoContainer[]): number[] {
  return BAY_CENTERS.map((_, bay) => bay).filter((bay) =>
    containers.some((c) => c.bay === bay && c.zone === 'deck') && !containers.some((c) => c.bay === bay && c.zone === 'hold'));
}

export const ROW_INDICES = Array.from({ length: ROWS }, (_, row) => row);
