import { mulberry32 } from '../utils/math';

/**
 * Kế hoạch xếp hàng (stowage) của tàu mẫu: lưới bay × hàng × tầng trên boong
 * và trong hầm, màu theo cảng dỡ. Hai hầm giữa để mở nắp (nhìn thấy hàng
 * dưới boong), các hầm còn lại đóng nắp có hàng trên boong; bay sát lầu cầu
 * trên boong để trống làm khoảng tầm nhìn.
 */

export type PortId = 'danang' | 'haiphong' | 'hongkong' | 'other';
export type CargoZone = 'deck' | 'hold';

export interface PortInfo {
  id: PortId;
  name: string;
  color: string;
  dischargeOrder: number;
  palette: string[];
}

export const PORTS: PortInfo[] = [
  {
    id: 'danang',
    name: 'Đà Nẵng',
    color: '#2f6da3',
    dischargeOrder: 1,
    palette: ['#2f6da3', '#35618e', '#4a7fb0', '#2b5f8f'],
  },
  {
    id: 'haiphong',
    name: 'Hải Phòng',
    color: '#c97e2c',
    dischargeOrder: 2,
    palette: ['#c97e2c', '#d18a3a', '#b56a24', '#cd8534'],
  },
  {
    id: 'hongkong',
    name: 'Hồng Kông',
    color: '#3e7d4f',
    dischargeOrder: 3,
    palette: ['#3e7d4f', '#4a8a5c', '#35704a', '#437f52'],
  },
  {
    id: 'other',
    name: 'Khác',
    color: '#8a9299',
    dischargeOrder: 99,
    palette: ['#8a9299', '#97a1a8', '#7d868e', '#a7b0b8'],
  },
];

/** Màu container theo cảng dỡ hoặc theo khối lượng (xanh nhạt → đỏ đậm). */
export function containerColor(
  container: Pick<CargoContainer, 'port' | 'shade' | 'weight'>,
  mode: 'port' | 'weight' = 'port',
): string {
  if (mode === 'port') {
    const info = PORTS.find((p) => p.id === container.port) ?? PORTS[3];
    return info.palette[container.shade % info.palette.length];
  }
  const t = Math.max(0, Math.min(1, (container.weight - 4) / 26));
  return `hsl(${Math.round(200 - 200 * t)} 62% ${Math.round(66 - 20 * t)}%)`;
}

export type BayHalf = 'bow' | 'stern';
export interface CargoContainer {
  half?: BayHalf;
  feet?: 20 | 40;
  origin?: string;
  id: number;
  bay: number;
  row: number;
  tier: number;
  zone: CargoZone;
  port: PortId;
  weight: number;
  shade: number;
}

export const BAY_CENTERS = [-39, -25.6, -12.2, 1.2, 14.6, 28, 41.4, 54.8];
// Sức chứa tầng boong theo Bay 02 → 30. Bay 30 vẫn có 3 tầng boong ở khu đuôi.
// Bốn vị trí boong đồng nhất cho mọi Bay: 82, 84, 86, 88.
export const BAY_TIER_CAPS = [3, 4, 5, 5, 5, 5, 4, 3];
export const OPEN_BAYS = [2, 3, 4, 5];
export const COVERED_BAYS = BAY_CENTERS.map((_, bay) => bay);
export const ROWS = 10;
export const ROW_PITCH = 2.5;
export const TIER_PITCH = 2.62;
export const MAX_DECK_TIERS = 5;
// Năm tầng hầm hiển thị theo Bay Plan tham chiếu: 02, 04, 06, 08, 10.
export const MAX_HOLD_TIERS = 4;
export const CONT_40 = { w: 2.44, h: 2.59, l: 12.2 };
export const LPP = 140;
export const HOLD_TANK_TOP_Y = 2.3;

export function rowCenterX(row: number): number {
  return (row - (ROWS - 1) / 2) * ROW_PITCH;
}

/** Số hiệu hàng sàn: hàng hai bên tâm (01/02) ở giữa, tăng dần ra mạn. */
export function displayRowNumber(row: number): number {
  return row < ROWS / 2 ? (ROWS / 2 - row) * 2 : (row - ROWS / 2) * 2 + 1;
}

/** Số hiệu bay 40 ft đánh từ mũi: 02 (mũi) … 30 (lái). */
export function displayBayNumber(bay: number): number {
  return (BAY_CENTERS.length - 1 - bay) * 4 + 2;
}

export function portForBay(bay: number): PortId {
  if (bay <= 2) return 'danang';
  if (bay <= 5) return 'haiphong';
  return 'hongkong';
}

/** Hàng ngang trong được phép theo bay/vùng: hẹp dần ở hai đầu tàu cho khớp thân. */
export function rowsForBay(bay: number, zone: CargoZone): [number, number] {
  if (zone === 'deck') {
    if (bay === 6) return [1, 8];
    if (bay === 7) return [2, 7];
    return [0, 9];
  }
  if (bay === 0) return [1, 8];
  if (bay === 6) return [1, 8];
  if (bay === 7) return [2, 7];
  return [1, 8];
}

/**
 * Dải hàng thực tế của một tầng trong mặt cắt Bay.
 * Trong hầm, các tầng trên thu hẹp theo hình thân tàu; vì vậy không thể
 * vẽ/xếp cùng một dải hàng cho mọi tầng như một hình chữ nhật.
 */
export function rowsForTier(bay: number, zone: CargoZone, tier: number): [number, number] {
  const [lo, hi] = rowsForBay(bay, zone);
  if (zone !== 'hold') return [lo, hi];
  const capacity = bay === 7 ? 3 : MAX_HOLD_TIERS;
  // Tầng đáy giữ toàn bộ bề rộng; hai tầng trên thu hẹp dần theo mạn tàu.
  const inset = tier >= capacity - 1 ? 2 : tier === capacity - 2 ? 1 : 0;
  return [Math.min(lo + inset, hi), Math.max(hi - inset, lo)];
}

export function tierLabel(zone: CargoZone, tier: number): string {
  const value = zone === 'deck' ? 82 + tier * 2 : (tier + 1) * 2;
  return String(value).padStart(2, '0');
}

function makeContainer(
  random: () => number,
  id: number,
  bay: number,
  row: number,
  tier: number,
  zone: CargoZone,
): CargoContainer {
  const port: PortId = random() < 0.1 ? 'other' : portForBay(bay);
  const base = zone === 'hold' ? 16 + random() * 12 : 11 + random() * 15;
  const decay = zone === 'hold' ? 1 - tier * 0.1 : 1 - tier * 0.06;
  return {
    id,
    bay,
    row,
    tier,
    zone,
    port,
    weight: Math.round(Math.min(Math.max(base * decay, 4), 28) * 10) / 10,
    shade: Math.floor(random() * 4),
  };
}

export function initialStow(seed = 11): CargoContainer[] {
  const random = mulberry32(seed);
  const containers: CargoContainer[] = [];
  let nextId = 1;

  // Hàng trong hầm (mọi bay), 4 tầng, thu hẹp hàng ở hai đầu tàu.
  BAY_CENTERS.forEach((_, bay) => {
    const cap = bay === 7 ? 3 : MAX_HOLD_TIERS;
    for (let tier = 0; tier < cap; tier += 1) {
      const [tierStart, tierEnd] = rowsForTier(bay, 'hold', tier);
      for (let row = tierStart; row <= tierEnd; row += 1) {
        containers.push(makeContainer(random, nextId, bay, row, tier, 'hold'));
        nextId += 1;
      }
    }
  });

  // Một vài container 20 ft mẫu để Bay Plan thể hiện được hai nửa bay.
  for (const [bay, row, half] of [[7, 4, 'bow'], [6, 5, 'stern'], [1, 6, 'bow']] as const) {
    const tier = stackHeight(containers, bay, row, 'hold');
    const cap = bay === 7 ? 3 : MAX_HOLD_TIERS;
    if (tier >= cap) continue;
    containers.push({
      ...makeContainer(random, nextId, bay, row, tier, 'hold'),
      feet: 20,
      half,
    });
    nextId += 1;
  }

  // Hàng trên boong: chỉ trên các hầm đóng nắp, bay sát lầu cầu để trống.
  BAY_CENTERS.forEach((_, bay) => {
    const cap = BAY_TIER_CAPS[bay];
    if (cap <= 0 || !COVERED_BAYS.includes(bay)) return;
    const [rowStart, rowEnd] = rowsForBay(bay, 'deck');
    for (let row = rowStart; row <= rowEnd; row += 1) {
      const tiers = cap;
      for (let tier = 0; tier < tiers; tier += 1) {
        containers.push(makeContainer(random, nextId, bay, row, tier, 'deck'));
        nextId += 1;
      }
    }
  });

  // Trạng thái ban đầu phải cho thấy cả hai kích thước trên tàu. Việc đổi
  // một ô 40 ft thành 20 ft là an toàn vì mỗi ô chỉ có một container.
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
  return mixed;
}

type Footprint = Pick<CargoContainer, 'feet' | 'half'>;

export function occupies(c: Footprint, half: BayHalf): boolean {
  return c.feet !== 20 || (c.half ?? 'bow') === half;
}

export function overlaps(a: Footprint, b: Footprint): boolean {
  return a.feet !== 20 || occupies(b, a.half ?? 'bow');
}

export function cargoZ(c: Footprint & {bay: number}): number {
  const offset = c.feet === 20 ? (c.half === 'stern' ? -1 : 1) * CONT_40.l / 4 : 0;
  return BAY_CENTERS[c.bay] + offset;
}

export function stackHeight(
  containers: CargoContainer[],
  bay: number,
  row: number,
  zone: CargoZone = 'deck',
  half?: BayHalf,
): number {
  let height = 0;
  for (const container of containers) {
    if (container.zone === zone && container.bay === bay && container.row === row && (!half || occupies(container, half))) {
      height = Math.max(height, container.tier + 1);
    }
  }
  return height;
}

export function topContainer(
  containers: CargoContainer[],
  bay: number,
  row: number,
  zone: CargoZone = 'deck',
  half?: BayHalf,
): CargoContainer | null {
  let top: CargoContainer | null = null;
  for (const container of containers) {
    if (container.zone === zone && container.bay === bay && container.row === row && (!half || occupies(container, half))) {
      if (!top || container.tier > top.tier) top = container;
    }
  }
  return top;
}

export function stackContainers(
  containers: CargoContainer[],
  bay: number,
  row: number,
  zone: CargoZone,
): CargoContainer[] {
  return containers
    .filter((item) => item.zone === zone && item.bay === bay && item.row === row)
    .sort((a, b) => a.tier - b.tier);
}

export function containerCenterHeight(container: CargoContainer, deckYAt: (z: number) => number): number {
  if (container.zone === 'hold') {
    return HOLD_TANK_TOP_Y + CONT_40.h / 2 + container.tier * TIER_PITCH;
  }
  const bayZ = cargoZ(container);
  return deckYAt(bayZ) + 1.65 + CONT_40.h / 2 + container.tier * TIER_PITCH;
}

export interface CargoTotals {
  weight: number;
  teu: number;
  momentVertical: number;
  momentLongFromAP: number;
  momentTransverse: number;
}

export function cargoTotals(
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
): CargoTotals {
  let weight = 0;
  let momentVertical = 0;
  let momentLongFromAP = 0;
  let momentTransverse = 0;

  for (const container of containers) {
    weight += container.weight;
    momentVertical += container.weight * containerCenterHeight(container, deckYAt);
    momentLongFromAP += container.weight * (cargoZ(container) + LPP / 2);
    momentTransverse += container.weight * rowCenterX(container.row);
  }

  return {
    weight,
    teu: containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0),
    momentVertical,
    momentLongFromAP,
    momentTransverse,
  };
}

export function nextContainerId(containers: CargoContainer[]): number {
  return containers.reduce((max, container) => Math.max(max, container.id), 0) + 1;
}
