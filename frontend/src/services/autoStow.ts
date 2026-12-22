import { mulberry32 } from '../utils/math';
import {
  BAY_CENTERS,
  BAY_TIER_CAPS,
  LPP,
  MAX_HOLD_TIERS,
  PORTS,
  ROWS,
  displayBayNumber,
  overlaps,
  displayRowNumber,
  rowCenterX,
  rowsForBay,
  holdTierCapacity,
  holdBaseTier,
  holdSlotFits,
  tierLabel,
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

export function totalSlots(): number {
  let total = 0;
  for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
    for (const zone of ['hold', 'deck'] as const) {
      const [r0, r1] = rowsForBay(bay, zone);
      total += (r1 - r0 + 1) * tierCapacity(bay, zone);
    }
  }
  return total;
}

/* ------------------------------------------------------------------------ */
/*  Danh sách hàng (booking) & sinh khối lượng                              */
/* ------------------------------------------------------------------------ */

export interface Booking {
  port: PortId;
  count: number;
  minWeight: number;
  maxWeight: number;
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

export type StowStrategy = 'port-tier' | 'port-bay' | 'weight' | 'heavy-top';

export const STRATEGIES: Array<{ value: StowStrategy; label: string; description: string }> = [
  {
    value: 'port-tier',
    label: 'Theo cảng + khối lượng',
    description:
      'Cảng dỡ sau xếp dưới, cảng dỡ trước xếp trên (không đè hàng). Trong cùng cảng: nặng dưới, nhẹ trên. Chọn ô để cân bằng nghiêng và chúi.',
  },
  {
    value: 'port-bay',
    label: 'Mỗi cảng một khu bay',
    description:
      'Chia khu bay riêng cho từng cảng (Đà Nẵng phía lái → Hồng Kông phía mũi). Không đè hàng nhưng dễ gây chúi.',
  },
  {
    value: 'weight',
    label: 'Chỉ theo khối lượng',
    description:
      'Nặng dưới nhẹ trên trên toàn tàu (KG thấp nhất), bỏ qua thứ tự cảng → có thể phát sinh hàng bị đè (overstow).',
  },
  {
    value: 'heavy-top',
    label: 'Nặng trên (sai — để so sánh)',
    description: 'Cố ý xếp nhẹ dưới, nặng trên để thấy KG tăng, GM giảm, ổn định xấu đi.',
  },
];

export interface AutoStowOptions {
  strategy: StowStrategy;
  /** Dùng cho phương án hợp lý: tạo ba lớp boong liên tục trước khi lấp các tầng hầm còn lại. */
  deckThreeTiers?: boolean;
  /** Thiên về một mạn (dùng cho bài học về nghiêng). */
  sideBias?: 'port' | 'starboard' | null;
  /** Thiên về mũi/lái (dùng cho bài học về chúi). */
  longBias?: 'fwd' | 'aft' | null;
  /** LCG mục tiêu tính từ AP (≈ LCB để tàu cân bằng dọc). */
  targetLcg?: number;
  /** Trọng lượng và mômen dọc của phần không phải hàng (tàu không + dằn + tiêu hao). */
  baseWeight?: number;
  baseMomentL?: number;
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

/** LCB của tàu mẫu gần như không đổi (≈ 64,7 m từ AP) trong dải mớn 6–10 m. */
export const DEFAULT_TARGET_LCG = 64.7;

function sortCargo(items: CargoItem[], strategy: StowStrategy): CargoItem[] {
  const list = [...items];
  if (strategy === 'weight') return list.sort((a, b) => b.weight - a.weight);
  if (strategy === 'heavy-top') return list.sort((a, b) => a.weight - b.weight);
  // Cảng dỡ sau lên trước (nằm dưới), cùng cảng thì nặng trước.
  return list.sort(
    (a, b) => dischargeOrder(b.port) - dischargeOrder(a.port) || b.weight - a.weight,
  );
}

/**
 * Xếp hàng theo từng "lớp" từ dưới lên (hầm tầng 02 → 08, rồi boong 82 → 90).
 * Mỗi container chọn ô trống trong lớp hiện tại có hàm chi phí nhỏ nhất:
 *   J = |ΣM_y|/(W·B/2) + |LCG − LCG*|/(L/2) + độ lệch thiên vị
 * trong đó ΣM_y = Σw·y là mômen ngang, LCG* là LCG mục tiêu.
 */
export function autoStow(items: CargoItem[], options: AutoStowOptions): AutoStowResult {
  const sorted = sortCargo(items, options.strategy);
  const target = options.targetLcg ?? DEFAULT_TARGET_LCG;
  let weight = options.baseWeight ?? 0;
  let momentL = options.baseMomentL ?? weight * target;
  let momentT = 0;
  const height = new Map<string, number>();
  const key = (bay: number, row: number, zone: CargoZone) => `${bay}:${row}:${zone}`;
  const containers: CargoContainer[] = [];

  // Khu bay theo cảng (chiến lược port-bay).
  const bayOwner = new Map<number, PortId>();
  if (options.strategy === 'port-bay') {
    const ports = [...new Set(sorted.map((i) => i.port))].sort(
      (a, b) => dischargeOrder(a) - dischargeOrder(b),
    );
    let bay = 0;
    for (const port of ports) {
      const need = sorted.filter((i) => i.port === port).length;
      let cap = 0;
      while (bay < BAY_CENTERS.length && cap < need) {
        const [d0, d1] = rowsForBay(bay, 'deck');
        cap += (d1 - d0 + 1) * tierCapacity(bay, 'deck');
        for (let row = 0; row < ROWS; row += 1) {
          for (let tier = 0; tier < MAX_HOLD_TIERS; tier += 1) if (holdSlotFits(bay, row, tier)) cap += 1;
        }
        bayOwner.set(bay, port);
        bay += 1;
      }
    }
  }

  const levels = options.deckThreeTiers
    ? [
        ...Array.from({ length: 2 }, (_, tier) => ({ zone: 'hold' as const, tier })),
        ...Array.from({ length: 3 }, (_, tier) => ({ zone: 'deck' as const, tier })),
        ...Array.from({ length: MAX_HOLD_TIERS - 2 }, (_, i) => ({ zone: 'hold' as const, tier: i + 2 })),
        ...Array.from({ length: 2 }, (_, i) => ({ zone: 'deck' as const, tier: i + 3 })),
      ]
    : LEVELS;
  let levelIndex = 0;
  let unplaced = 0;
  for (const item of sorted) {
    let placed = false;
    for (let li = levelIndex; li < levels.length && !placed; li += 1) {
      const level = levels[li];
      let best: { bay: number; row: number; cost: number } | null = null;
      for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
        if (level.tier >= tierCapacity(bay, level.zone)) continue;
        if (options.strategy === 'port-bay') {
          const owner = bayOwner.get(bay);
          if (owner !== undefined && owner !== item.port) continue;
        }
        // Thiên lệch (bài học): chỉ dùng nửa tàu phía trước/sau.
        if (options.longBias === 'fwd' && bay < BAY_CENTERS.length / 2) continue;
        if (options.longBias === 'aft' && bay >= BAY_CENTERS.length / 2) continue;
        const [r0, r1] = rowsForBay(bay, level.zone);
        for (let row = r0; row <= r1; row += 1) {
          // Hầm: chồng bắt đầu ở tầng đáy lọt vỏ tàu và chỉ dùng ô lọt vỏ.
          const base = level.zone === 'hold' ? holdBaseTier(bay, row) : 0;
          if (base < 0) continue;
          if ((height.get(key(bay, row, level.zone)) ?? base) !== level.tier) continue;
          if (level.zone === 'hold' && !holdSlotFits(bay, row, level.tier)) continue;
          const x = BAY_CENTERS[bay] + LPP / 2;
          const y = rowCenterX(row);
          // Thiên lệch (bài học): chỉ dùng các hàng ở một mạn.
          if (options.sideBias === 'starboard' && y < 0) continue;
          if (options.sideBias === 'port' && y > 0) continue;
          const w2 = weight + item.weight;
          let cost =
            Math.abs(momentT + item.weight * y) / (w2 * 12.5) +
            Math.abs((momentL + item.weight * x) / w2 - target) / (LPP / 2);
          if (!best || cost < best.cost - 1e-12) best = { bay, row, cost };
        }
      }
      if (best) {
        const tier = level.tier;
        height.set(key(best.bay, best.row, level.zone), tier + 1);
        const id = containers.length + 1;
        containers.push({
          id,
          bay: best.bay,
          row: best.row,
          tier,
          zone: level.zone,
          port: item.port,
          weight: item.weight,
          shade: id % 4,
        });
        weight += item.weight;
        momentL += item.weight * (BAY_CENTERS[best.bay] + LPP / 2);
        momentT += item.weight * rowCenterX(best.row);
        placed = true;
        // Chỉ tiến lên lớp mới khi lớp hiện tại hết chỗ (giữ trọng tâm thấp).
        if (options.strategy !== 'port-bay') levelIndex = li;
      }
    }
    if (!placed) unplaced += 1;
  }
  // Thứ tự thao tác: bay (từ mũi) → row → zone/tier (từ dưới lên), khớp cách
  // đọc sơ đồ bay BBRRTT và trình tự cẩu trong mô phỏng tham khảo.
  const zoneOrder = (zone: CargoZone): number => (zone === 'hold' ? 0 : 1);
  containers.sort(
    (a, b) =>
      a.bay - b.bay ||
      a.row - b.row ||
      zoneOrder(a.zone) - zoneOrder(b.zone) ||
      a.tier - b.tier,
  );
  containers.forEach((container, index) => { container.id = index + 1; });
  // Bay Plan cần giữ rõ kích thước. Một số lô hàng cũ không có trường feet,
  // vì vậy bổ sung các container 20 ft xen kẽ và đặt chúng ở một nửa bay.
  // Container còn lại được ghi rõ 40 ft để mã BBRRTT luôn nhất quán.
  const stackSizes = new Map<string, { feet: 20 | 40 }>();
  const mixed: CargoContainer[] = [];
  containers.forEach((container) => {
    const key = `${container.bay}:${container.row}:${container.zone}`;
    let size = stackSizes.get(key);
    if (!size) {
      const stackParity = container.bay + container.row + (container.zone === 'deck' ? 1 : 0);
      size = stackParity % 2 === 0 ? { feet: 20 } : { feet: 40 };
      stackSizes.set(key, size);
    }
    if (size.feet === 20) {
      mixed.push({ ...container, id: mixed.length + 1, feet: 20, half: 'bow' });
      mixed.push({ ...container, id: mixed.length + 1, feet: 20, half: 'stern' });
    } else {
      mixed.push({ ...container, id: mixed.length + 1, feet: 40, half: undefined });
    }
  });
  return { containers: mixed, unplaced };
}

/* ------------------------------------------------------------------------ */
/*  Kiểm tra hàng bị đè (overstow)                                          */
/* ------------------------------------------------------------------------ */

/**
 * Container bị đè khi có container phía trên cùng chồng (kể cả hàng trên nắp
 * hầm đè lên hàng trong hầm) thuộc cảng dỡ SAU nó → phải dỡ tạm (restow).
 */
export function overstowed(containers: CargoContainer[]): CargoContainer[] {
  const level = (c: CargoContainer) => (c.zone === 'hold' ? c.tier : 100 + c.tier);
  const stacks = new Map<string, CargoContainer[]>();
  for (const c of containers) {
    const k = `${c.bay}:${c.row}`;
    const list = stacks.get(k) ?? [];
    list.push(c);
    stacks.set(k, list);
  }
  const result: CargoContainer[] = [];
  for (const list of stacks.values()) {
    for (const c of list) {
      const blocked = list.some(
        (other) => overlaps(c, other) && level(other) > level(c) && dischargeOrder(other.port) > dischargeOrder(c.port),
      );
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

export const ROW_INDICES = Array.from({ length: ROWS }, (_, row) => row);
