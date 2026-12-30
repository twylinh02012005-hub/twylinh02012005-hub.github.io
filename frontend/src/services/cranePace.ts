import { overlaps, type CargoContainer } from './stowage';

/** Xếp hoặc dỡ cả loạt nhanh hơn từng container chừng này lần. */
const BULK_BOOST = 1.5;
/** Đo trên mô hình: hai cẩu đặt được một container sau chừng này ở nhịp 1 (s), kể cả lúc chờ xe và chuyển bay. */
const CREW_SECONDS = 5.15;

/** Các tốc độ chọn được. Quá 20× thì mắt không còn theo kịp từng container. */
export const CRANE_SPEEDS = [1, 5, 10, 20] as const;
export const TOP_SPEED = 20;

/** Nhịp chạy của cẩu và xe so với tốc độ thật. Nhanh đến đâu mỗi cẩu vẫn gắp và thả từng container một. */
export const cranePace = (rate: number, bulk: boolean): number => Math.min(rate * (bulk ? BULK_BOOST : 1), TOP_SPEED);

/** Số container hai cẩu làm xong trong một giây. */
export const cargoPerSecond = (rate: number, bulk: boolean): number => cranePace(rate, bulk) / CREW_SECONDS;

/** Ước tính thời gian hai cẩu xếp cả loạt `count` container (s). */
export const bulkSeconds = (count: number, rate: number): number => count / cargoPerSecond(rate, true);

/** `other` phải xong trước `c`: nằm dưới khi xếp, nằm trên khi dỡ. Hai container ở cùng bay, cùng vùng. */
const goesFirst = (other: CargoContainer, c: CargoContainer, kind: 'load' | 'discharge'): boolean =>
  other.row === c.row && (kind === 'load' ? other.tier < c.tier : other.tier > c.tier) && overlaps(other, c);

/**
 * Các container của bay có thể đi ngay. Khi xếp, mọi container bên dưới phải đã nằm trên tàu;
 * khi dỡ, mọi container bên trên phải đã rời tàu. Nhờ vậy không lúc nào có container nằm trên chỗ trống.
 */
export function movable(queue: readonly CargoContainer[], bay: number, zone: CargoContainer['zone'], kind: 'load' | 'discharge'): CargoContainer[] {
  const left = queue.filter((c) => c.bay === bay && c.zone === zone);
  return left.filter((c) => !left.some((other) => goesFirst(other, c, kind)));
}

/** Thời gian ước tính viết cho người đọc: dưới 90 giây làm tròn 5 giây, còn lại theo phút. */
export const paceText = (seconds: number): string =>
  seconds < 90 ? `${Math.max(1, Math.round(seconds / 5) * 5)} giây` : `${Math.round(seconds / 60)} phút`;
