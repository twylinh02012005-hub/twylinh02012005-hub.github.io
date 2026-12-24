import { overlaps, type CargoContainer } from './stowage';

/**
 * Cẩu và xe không chạy nhanh hơn mức này (lần so với tốc độ thật). Nhanh hơn thì mỗi khung hình xe đi vài mét,
 * mắt thấy nhảy cóc dù hình vẫn đủ 60 khung/giây.
 */
export const MAX_PACE = 6;
/** Xếp hoặc dỡ cả loạt nhanh hơn từng container chừng này lần, đủ để có dòng container ngay từ tốc độ 1. */
const BULK_BOOST = 7;
/** Khoảng cách giữa hai container trong dòng khi tốc độ yêu cầu là 1 (s). */
const STREAM_GAP = 3.2;
/** Dày hơn thì hai container liền nhau trong dòng chạm nhau (s). */
const MIN_GAP = 1 / 15;
/** Đo thực tế: ngoài dòng, chính cẩu cũng đặt được một container sau chừng này (s). */
const OWN_CYCLE = 2;
/** Thời gian hai cẩu chuyển bay và đổi từ hầm lên boong trong một lượt cả tàu (s). */
const SHIFT_SECONDS = 8;

/**
 * Nhịp chạy của cẩu và xe. Tốc độ vượt `MAX_PACE` không làm cẩu chạy nhanh thêm mà thành dòng container
 * nối tiếp nhau dưới mỗi cẩu: `gap` là số giây giữa hai container, Infinity là không có dòng.
 */
export function cranePace(rate: number, bulk: boolean): { pace: number; gap: number } {
  const wanted = rate * (bulk ? BULK_BOOST : 1);
  return { pace: Math.min(wanted, MAX_PACE), gap: wanted > MAX_PACE ? Math.max(MIN_GAP, STREAM_GAP / wanted) : Infinity };
}

/** Ước tính thời gian hai cẩu xếp cả loạt `count` container (s). */
export const bulkSeconds = (count: number, rate: number): number => count / (2 / cranePace(rate, true).gap + 2 / OWN_CYCLE) + SHIFT_SECONDS;

export interface MoveRule {
  bay: number;
  zone: CargoContainer['zone'];
  kind: 'load' | 'discharge';
  /** Đang trên đường tới chỗ. Mọi container bay cùng thời gian nên cái đi trước luôn tới trước. */
  airborne: ReadonlySet<CargoContainer>;
  /** Cẩu đã nhận, sẽ tới chỗ sau. */
  held: readonly (CargoContainer | null | undefined)[];
}

/** `other` phải xong trước `c`: nằm dưới khi xếp, nằm trên khi dỡ. */
const goesFirst = (other: CargoContainer, c: CargoContainer, kind: MoveRule['kind']): boolean =>
  other.bay === c.bay && other.zone === c.zone && other.row === c.row
  && (kind === 'load' ? other.tier < c.tier : other.tier > c.tier) && overlaps(other, c);

/** Các container trong hàng đợi còn phải xong trước `item`. */
export const waitingFor = (queue: readonly CargoContainer[], item: CargoContainer, kind: MoveRule['kind']): CargoContainer[] =>
  queue.filter((other) => goesFirst(other, item, kind));

/**
 * Container kế tiếp của bay có thể đi ngay. Khi xếp, mọi container bên dưới phải đã tới hoặc đang trên đường;
 * khi dỡ, mọi container bên trên phải đã rời tàu. Nhờ vậy không lúc nào có container nằm trên chỗ trống.
 */
export function nextToMove(queue: readonly CargoContainer[], { bay, zone, kind, airborne, held }: MoveRule): CargoContainer | undefined {
  const left = queue.filter((c) => c.bay === bay && c.zone === zone && !airborne.has(c));
  return left.find((c) => !held.includes(c) && !left.some((other) => goesFirst(other, c, kind)));
}
