import { overlaps, type CargoContainer } from './stowage';

/** Xếp hoặc dỡ cả loạt nhanh hơn từng container chừng này lần. */
const BULK_BOOST = 1.5;
/** Đo trên mô hình: hai cẩu đặt được một container sau chừng này ở nhịp 1 (s), kể cả lúc chờ xe và chuyển bay. */
const CREW_SECONDS = 5.6;

/** Các tốc độ chọn được. Quá 20× thì mắt không còn theo kịp từng container. */
export const CRANE_SPEEDS = [1, 5, 10, 20] as const;
export const TOP_SPEED = 20;

/** Nhịp chạy của cẩu và xe so với tốc độ thật. Nhanh đến đâu mỗi cẩu vẫn gắp và thả từng container một. */
export const cranePace = (rate: number, bulk: boolean): number => Math.min(rate * (bulk ? BULK_BOOST : 1), TOP_SPEED);

/** Số container hai cẩu làm xong trong một giây. */
export const cargoPerSecond = (rate: number, bulk: boolean): number => cranePace(rate, bulk) / CREW_SECONDS;

/** Ước tính thời gian hai cẩu xếp cả loạt `count` container (s). */
export const bulkSeconds = (count: number, rate: number): number => count / cargoPerSecond(rate, true);

export interface MoveRule {
  bay: number;
  zone: CargoContainer['zone'];
  kind: 'load' | 'discharge';
  /** Cẩu đã nhận hoặc sẽ nhận, không chọn lại. */
  held: readonly (CargoContainer | null | undefined)[];
  /** Coi như đã làm xong: container cẩu của bay đang đưa đi, khi tìm container cho lượt sau. */
  finishing?: CargoContainer | null;
}

/** `other` phải xong trước `c`: nằm dưới khi xếp, nằm trên khi dỡ. */
const goesFirst = (other: CargoContainer, c: CargoContainer, kind: MoveRule['kind']): boolean =>
  other.bay === c.bay && other.zone === c.zone && other.row === c.row
  && (kind === 'load' ? other.tier < c.tier : other.tier > c.tier) && overlaps(other, c);

/**
 * Container kế tiếp của bay có thể đi ngay. Khi xếp, mọi container bên dưới phải đã nằm trên tàu;
 * khi dỡ, mọi container bên trên phải đã rời tàu. Nhờ vậy không lúc nào có container nằm trên chỗ trống.
 */
export function nextToMove(queue: readonly CargoContainer[], { bay, zone, kind, held, finishing }: MoveRule): CargoContainer | undefined {
  const left = queue.filter((c) => c.bay === bay && c.zone === zone && c !== finishing);
  return left.find((c) => !held.includes(c) && !left.some((other) => goesFirst(other, c, kind)));
}

/** Thời gian ước tính viết cho người đọc: dưới 90 giây làm tròn 5 giây, còn lại theo phút. */
export const paceText = (seconds: number): string =>
  seconds < 90 ? `${Math.max(1, Math.round(seconds / 5) * 5)} giây` : `${Math.round(seconds / 60)} phút`;
