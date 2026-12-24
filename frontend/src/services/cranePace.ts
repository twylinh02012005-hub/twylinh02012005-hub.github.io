import type { CargoContainer } from './stowage';

/**
 * Cẩu và xe không chạy nhanh hơn mức này (lần so với tốc độ thật). Nhanh hơn thì mỗi khung hình xe đi vài mét,
 * mắt thấy nhảy cóc dù hình vẫn đủ 60 khung/giây.
 */
export const MAX_PACE = 6;
/** Xếp hoặc dỡ cả loạt chạy nhanh gấp ba so với từng container. */
const BULK_BOOST = 3;

/** Nhịp hình ảnh và số container mỗi lượt cẩu. Phần tốc độ vượt `MAX_PACE` chuyển thành số container. */
export function cranePace(rate: number, bulk: boolean): { pace: number; perCycle: number } {
  const wanted = rate * (bulk ? BULK_BOOST : 1);
  const pace = Math.min(wanted, MAX_PACE);
  return { pace, perCycle: pace > 0 ? Math.max(1, Math.round(wanted / pace)) : 1 };
}

/**
 * Các container của một lượt cẩu: cùng bay, cùng vùng với `first` và theo đúng thứ tự hàng đợi.
 * Container cuối treo trên cẩu; những container trước nó lên hoặc rời tàu đều nhịp trong lượt đó,
 * nên không lúc nào có container nằm trên chỗ trống.
 */
export function cycleItems(queue: readonly CargoContainer[], first: CargoContainer, size: number): CargoContainer[] {
  const items: CargoContainer[] = [];
  for (let i = queue.indexOf(first); i >= 0 && i < queue.length && items.length < size; i += 1) {
    if (queue[i].bay === first.bay && queue[i].zone === first.zone) items.push(queue[i]);
  }
  return items;
}
