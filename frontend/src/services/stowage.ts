/**
 * Kế hoạch xếp hàng (stowage) của tàu mẫu: lưới bay × hàng × tầng trên boong
 * và trong hầm, màu theo cảng dỡ. Hai hầm giữa để mở nắp (nhìn thấy hàng
 * dưới boong), các hầm còn lại đóng nắp có hàng trên boong; bay sát lầu cầu
 * trên boong để trống làm khoảng tầm nhìn.
 */

import { MAX_GROSS, RANDOM_WEIGHT, TARE } from './containerWeight';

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
    color: '#3e8ed0',
    dischargeOrder: 1,
    palette: ['#2f6da3', '#35618e', '#4a7fb0', '#2b5f8f'],
  },
  {
    id: 'haiphong',
    name: 'Hải Phòng',
    color: '#e2a33b',
    dischargeOrder: 2,
    palette: ['#c97e2c', '#d18a3a', '#b56a24', '#cd8534'],
  },
  {
    id: 'hongkong',
    name: 'Hồng Kông',
    color: '#5baa7c',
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

/** Màu container trên hình vẽ phẳng: mỗi cảng một màu đều để thấy rõ từng lớp hàng. Mô hình 3D đổi sắc nhẹ giữa các container. */
export const planColor = (container: Pick<CargoContainer, 'port' | 'shade' | 'weight'>, mode: 'port' | 'weight' = 'port'): string =>
  mode === 'port' ? (PORTS.find((p) => p.id === container.port) ?? PORTS[3]).color : containerColor(container, mode);

/** Màu container theo cảng dỡ hoặc theo khối lượng (xanh nhạt → đỏ đậm). */
export function containerColor(
  container: Pick<CargoContainer, 'port' | 'shade' | 'weight'>,
  mode: 'port' | 'weight' = 'port',
): string {
  if (mode === 'port') {
    const info = PORTS.find((p) => p.id === container.port) ?? PORTS[3];
    return info.palette[container.shade % info.palette.length];
  }
  const t = Math.max(0, Math.min(1, (container.weight - TARE[20]) / (MAX_GROSS - TARE[20])));
  // Three.js chỉ đọc được dạng có dấu phẩy.
  return `hsl(${Math.round(200 - 200 * t)}, 62%, ${Math.round(66 - 20 * t)}%)`;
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
// Năm tầng hầm theo Bay Plan tham chiếu: 02, 04, 06, 08, 10 (tầng 10 nằm trong thành miệng hầm).
export const MAX_HOLD_TIERS = 5;
export const CONT_40 = { w: 2.44, h: 2.59, l: 12.2 };
/** Tải tối đa của một chồng trên mỗi nửa bay (t). Ngưỡng minh họa theo mô phỏng Lasan. */
export const STACK_LIMITS = { deck: 80, hold: 120 };
export const LPP = 140;
export const HOLD_TANK_TOP_Y = 2.3;

/** Hoành độ tâm hàng (m) dùng để tính, dương về mạn phải. */
export function rowCenterX(row: number): number {
  return (row - (ROWS - 1) / 2) * ROW_PITCH;
}

/**
 * Hoành độ của hàng trong cảnh 3D. Phần tính lấy mạn phải là dương, còn trong cảnh 3D mũi là +z và phía trên là +y nên
 * mạn phải nằm ở phía −x. Mọi thứ vẽ trong cảnh phải dùng hàm này, không dùng thẳng `rowCenterX`.
 */
export const sceneX = (row: number): number => -rowCenterX(row);

/** Số hiệu hàng sàn: hàng hai bên tâm (01/02) ở giữa, tăng dần ra mạn. */
export function displayRowNumber(row: number): number {
  return row < ROWS / 2 ? (ROWS / 2 - row) * 2 : (row - ROWS / 2) * 2 + 1;
}

/** Số hiệu bay 40 ft đánh từ mũi: 02 (mũi) … 30 (lái). */
export function displayBayNumber(bay: number): number {
  return (BAY_CENTERS.length - 1 - bay) * 4 + 2;
}

/**
 * Ô hầm lọt vỏ tàu, lấy từ mô hình 3D (buildFeederHull): một ô hợp lệ khi bốn góc
 * container (đáy và đỉnh, ba điểm dọc nửa bay) đều nằm trong mặt cắt vỏ và lọt qua miệng hầm.
 * Miệng hầm rộng khoảng 23,4 m nên hầm chỉ có 8 hàng (01–08); chỗ hàng 09/10 là két mạn.
 * Mỗi nửa bay là 5 dòng từ tầng 10 (trên) xuống tầng 02 (dưới); ký tự thứ i là Row
 * nội bộ i (0 = mạn trái ngoài cùng), '#' = lọt vỏ. Ở hai đầu tàu đáy vỏ thu hẹp nên
 * chồng hàng bắt đầu cao hơn và tầng dưới hẹp hơn tầng trên, giống Bay Plan tham chiếu.
 * Tạo lại bảng này nếu đổi vỏ tàu hoặc kích thước container.
 */
const HOLD_GRID: Record<BayHalf, string[]>[] = [
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 0 · Bay 30
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 1 · Bay 26
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 2 · Bay 22
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 3 · Bay 18
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 4 · Bay 14
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 5 · Bay 10
  { bow: ['.########.', '.########.', '.########.', '.########.', '.########.'],
    stern: ['.########.', '.########.', '.########.', '.########.', '.########.'] }, // bay 6 · Bay 6
  { bow: ['..######..', '..######..', '...####...', '...####...', '..........'],
    stern: ['.########.', '.########.', '.########.', '..######..', '..######..'] }, // bay 7 · Bay 2
];

function holdFits(bay: number, row: number, tier: number, half: BayHalf): boolean {
  return HOLD_GRID[bay]?.[half][MAX_HOLD_TIERS - 1 - tier]?.[row] === '#';
}

/** Vỏ tàu không đổi nên mỗi chồng chỉ dò một lần; các bước kiểm tra hỏi lại hàng nghìn lần mỗi nhịp. */
const holdColumns = new Map<string, readonly [number, number] | null>();

/**
 * Dải tầng [đáy, đỉnh] của chồng hàng trong hầm tại một hàng: đáy là tầng thấp nhất lọt vỏ
 * (hàng tựa lên đáy hầm/két hông), đỉnh là tầng liên tục cao nhất phía trên.
 * Bỏ trống `half` để lấy chồng 40 ft (phủ cả hai nửa): hai nửa phải cùng tầng đáy
 * để container 40 ft có đủ hai điểm đỡ.
 */
export function holdColumn(bay: number, row: number, half?: BayHalf): readonly [number, number] | null {
  const key = `${bay}:${row}:${half ?? ''}`;
  let known = holdColumns.get(key);
  if (known === undefined) holdColumns.set(key, known = findHoldColumn(bay, row, half));
  return known;
}

function findHoldColumn(bay: number, row: number, half?: BayHalf): [number, number] | null {
  const column = (side: BayHalf): [number, number] | null => {
    let base = 0;
    while (base < MAX_HOLD_TIERS && !holdFits(bay, row, base, side)) base += 1;
    if (base >= MAX_HOLD_TIERS) return null;
    let top = base;
    while (top + 1 < MAX_HOLD_TIERS && holdFits(bay, row, top + 1, side)) top += 1;
    return [base, top];
  };
  if (half) return column(half);
  const bow = column('bow');
  const stern = column('stern');
  if (!bow || !stern || bow[0] !== stern[0]) return null;
  return [bow[0], Math.min(bow[1], stern[1])];
}

/** Ô hầm (bay, row, tier) dùng được: 20 ft theo nửa `half`, 40 ft bỏ trống `half`. */
export function holdSlotFits(bay: number, row: number, tier: number, half?: BayHalf): boolean {
  const column = holdColumn(bay, row, half);
  return !!column && tier >= column[0] && tier <= column[1];
}

/** Tầng đáy của chồng hầm (đặt container đầu tiên), -1 nếu hàng này không xếp được. */
export function holdBaseTier(bay: number, row: number, half?: BayHalf): number {
  return holdColumn(bay, row, half)?.[0] ?? -1;
}

const holdRows = new Map<number, readonly [number, number]>();
/** Hàng ngang trong được phép theo bay/vùng: hẹp dần ở hai đầu tàu cho khớp thân. */
export function rowsForBay(bay: number, zone: CargoZone): readonly [number, number] {
  if (zone === 'deck') {
    // Boong hẹp dần về mũi: Bay 06 và Bay 02 đủ chỗ cho 8 hàng.
    if (bay >= 6) return [1, 8];
    return [0, 9];
  }
  const known = holdRows.get(bay);
  if (known) return known;
  // Hầm: mọi hàng có ít nhất một ô lọt vỏ.
  const rows = Array.from({ length: ROWS }, (_, row) => row)
    .filter((row) => holdColumn(bay, row, 'bow') || holdColumn(bay, row, 'stern'));
  const found = rows.length ? [rows[0], rows[rows.length - 1]] as const : [1, 0] as const;
  holdRows.set(bay, found);
  return found;
}

export function holdTierCapacity(_bay: number): number {
  return MAX_HOLD_TIERS;
}

/**
 * Dải hàng thực tế của một tầng trong mặt cắt Bay (theo vỏ tàu ở hầm).
 * Trả về [lo, hi] với lo > hi khi tầng đó không có ô nào.
 */
export function rowsForTier(bay: number, zone: CargoZone, tier: number, half?: BayHalf): readonly [number, number] {
  if (zone !== 'hold') return rowsForBay(bay, zone);
  const rows = Array.from({ length: ROWS }, (_, row) => row).filter((row) => holdSlotFits(bay, row, tier, half));
  return rows.length ? [rows[0], rows[rows.length - 1]] : [1, 0];
}

export function tierLabel(zone: CargoZone, tier: number): string {
  const value = zone === 'deck' ? 82 + tier * 2 : (tier + 1) * 2;
  return String(value).padStart(2, '0');
}

type Footprint = Pick<CargoContainer, 'feet' | 'half'>;

export function occupies(c: Footprint, half: BayHalf): boolean {
  return c.feet !== 20 || (c.half ?? 'bow') === half;
}

export function overlaps(a: Footprint, b: Footprint): boolean {
  return a.feet !== 20 || occupies(b, a.half ?? 'bow');
}

export interface OverloadedStack {
  bay: number;
  row: number;
  zone: CargoZone;
  /** Khối lượng cả chồng trên nửa bay nặng hơn (t). */
  load: number;
}

/** Các chồng nặng hơn sức chịu của mặt boong hoặc đáy hầm, nặng nhất so với giới hạn đứng đầu. */
export function overloadedStacks(containers: CargoContainer[]): OverloadedStack[] {
  const loads = new Map<string, Record<BayHalf, number> & Omit<OverloadedStack, 'load'>>();
  for (const c of containers) {
    const key = `${c.zone}:${c.bay}:${c.row}`;
    const stack = loads.get(key) ?? { bay: c.bay, row: c.row, zone: c.zone, bow: 0, stern: 0 };
    loads.set(key, stack);
    // Container 40 ft tựa lên cả hai nửa bay, mỗi nửa chịu một nửa khối lượng.
    const share = c.feet === 20 ? c.weight : c.weight / 2;
    for (const half of ['bow', 'stern'] as const) if (occupies(c, half)) stack[half] += share;
  }
  return [...loads.values()]
    .map(({ bow, stern, ...stack }) => ({ ...stack, load: Math.max(bow, stern) }))
    .filter(({ load, zone }) => load > STACK_LIMITS[zone] + 1e-6)
    .sort((a, b) => b.load / STACK_LIMITS[b.zone] - a.load / STACK_LIMITS[a.zone]);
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

/** Số TEU của một container: 20 ft là 1, 40 ft là 2. */
export const teuOf = (c: Pick<CargoContainer, 'feet'>): number => (c.feet === 20 ? 1 : 2);
export const countTeu = (containers: readonly Pick<CargoContainer, 'feet'>[]): number => containers.reduce((sum, c) => sum + teuOf(c), 0);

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
    teu: countTeu(containers),
    momentVertical,
    momentLongFromAP,
    momentTransverse,
  };
}

/** Khối lượng rút ngẫu nhiên cho container mới: số nguyên trong dải RANDOM_WEIGHT. */
export const randomCargoWeight = (): number =>
  RANDOM_WEIGHT.min + Math.floor(Math.random() * (RANDOM_WEIGHT.max - RANDOM_WEIGHT.min + 1));

export function nextContainerId(containers: CargoContainer[]): number {
  return containers.reduce((max, container) => Math.max(max, container.id), 0) + 1;
}
