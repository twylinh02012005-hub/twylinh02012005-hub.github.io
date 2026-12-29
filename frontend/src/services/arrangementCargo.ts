import { occupies, planColor, rowsForTier, type BayHalf, type CargoContainer, type CargoZone } from './stowage';

/** Một ô hàng trên bản bố trí chung. Bỏ trống `half` khi container 40 ft phủ cả hai nửa bay. */
export interface CargoBox {
  key: string;
  bay: number;
  zone: CargoZone;
  /** Tầng ở hình nhìn bên, hàng ngang ở hình nhìn bằng. */
  line: number;
  half?: BayHalf;
  /** Trống khi ô còn chờ cẩu xếp. */
  color?: string;
  /** Phần đã xếp của tầng, từ 0 đến 1. Hình nhìn bằng chỉ thấy container trên cùng nên luôn là 1. */
  fill: number;
}

type ColorBy = 'port' | 'weight';
interface Side { front?: CargoContainer; next?: CargoContainer; loaded: number }
interface Cell { bay: number; line: number; bow: Side; stern: Side }

const HALVES: BayHalf[] = ['bow', 'stern'];

/** Gom container theo ô nhìn thấy; ở mỗi nửa bay giữ container mà người nhìn thấy trước. */
function group(
  containers: CargoContainer[],
  waiting: CargoContainer[],
  place: (c: CargoContainer) => { key: string; line: number },
  hides: (c: CargoContainer, other: CargoContainer) => boolean,
): Map<string, Cell> {
  const cells = new Map<string, Cell>();
  const add = (c: CargoContainer, slot: 'front' | 'next') => {
    const { key, line } = place(c);
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = { bay: c.bay, line, bow: { loaded: 0 }, stern: { loaded: 0 } });
    for (const half of HALVES) {
      if (!occupies(c, half)) continue;
      const side = cell[half];
      const seen = side[slot];
      if (!seen || hides(c, seen)) side[slot] = c;
      if (slot === 'front') side.loaded += 1;
    }
  };
  containers.forEach((c) => add(c, 'front'));
  waiting.forEach((c) => add(c, 'next'));
  return cells;
}

/** Hai nửa bay cùng thấy một container 40 ft thì vẽ một ô dài, còn lại mỗi nửa một ô. */
function toBoxes(cells: Map<string, Cell>, colorBy: ColorBy, fillOf: (cell: Cell, zone: CargoZone, halves: BayHalf[]) => number): CargoBox[] {
  return [...cells].flatMap(([key, cell]) => {
    const seen = (half: BayHalf) => cell[half].front ?? cell[half].next;
    const box = (c: CargoContainer, halves: BayHalf[]): CargoBox => {
      const half = halves.length === 1 ? halves[0] : undefined;
      const loaded = !!cell[halves[0]].front;
      return {
        key: `${key}:${half ?? 'full'}`, bay: cell.bay, zone: c.zone, line: cell.line, half,
        color: loaded ? planColor(c, colorBy) : undefined,
        fill: loaded ? fillOf(cell, c.zone, halves) : 0,
      };
    };
    const [bow, stern] = [seen('bow'), seen('stern')];
    if (bow && bow === stern) return [box(bow, HALVES)];
    return [...(bow ? [box(bow, ['bow'])] : []), ...(stern ? [box(stern, ['stern'])] : [])];
  });
}

/** Hàng nhìn từ mạn phải: mỗi tầng thấy container ngoài cùng bên phải, kèm tỷ lệ số hàng ngang đã xếp. */
export function sideCargo(containers: CargoContainer[], waiting: CargoContainer[], colorBy: ColorBy): CargoBox[] {
  const cells = group(containers, waiting,
    (c) => ({ key: `${c.zone}:${c.bay}:${c.tier}`, line: c.tier }),
    (c, other) => c.row > other.row);
  return toBoxes(cells, colorBy, (cell, zone, halves) => {
    let loaded = 0;
    let room = 0;
    for (const half of halves) {
      const [first, last] = rowsForTier(cell.bay, zone, cell.line, half);
      loaded += cell[half].loaded;
      room += Math.max(0, last - first + 1);
    }
    return room ? Math.min(1, loaded / room) : 1;
  });
}

/** Hàng nhìn từ trên xuống: mỗi chồng thấy container trên cùng, hàng boong che hàng hầm. */
export function planCargo(containers: CargoContainer[], waiting: CargoContainer[], colorBy: ColorBy): CargoBox[] {
  const height = (c: CargoContainer) => c.tier + (c.zone === 'deck' ? 100 : 0);
  const cells = group(containers, waiting,
    (c) => ({ key: `${c.bay}:${c.row}`, line: c.row }),
    (c, other) => height(c) > height(other));
  return toBoxes(cells, colorBy, () => 1);
}

/** Container nhìn từ mạn phải: mỗi ô bay và tầng lấy container ngoài cùng phía mạn phải. */
export function outermostCargo(containers: CargoContainer[]) {
  const seen = new Map<string, CargoContainer>();
  for (const c of containers) {
    const key = [c.bay, c.zone, c.tier, c.feet === 20 ? c.half : 'full'].join();
    const other = seen.get(key);
    if (!other || c.row > other.row) seen.set(key, c);
  }
  return [...seen.values()];
}
