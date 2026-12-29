import { formatNumber } from '../utils/math';
import { isUnstable } from './loadingStability';

/** Phần trạng thái tải cần để nói tàu thay đổi ra sao. */
export interface ShipState { displacement: number; draftStern: number; draftBow: number; gm: number; heelDeg: number }

/** Mớn giữa tàu, cùng số với thẻ Mớn giữa ở bảng Trạng thái tải. */
export const midDraft = ({ draftStern, draftBow }: Pick<ShipState, 'draftStern' | 'draftBow'>): number => (draftStern + draftBow) / 2;

/** Câu ngắn nói thao tác làm tàu thay đổi ra sao, vd. "Nặng thêm 14 t, chìm thêm 1 cm, GM giảm 0,02 m". Bỏ qua các mức quá nhỏ để thấy. */
export function describeChange(before: ShipState, after: ShipState): string {
  const parts: string[] = [];
  const add = (change: number, least: number, up: string, down: string, digits: number, unit: string) => {
    if (Math.abs(change) >= least) parts.push(`${change > 0 ? up : down} ${formatNumber(Math.abs(change), digits)} ${unit}`);
  };
  add(after.displacement - before.displacement, 0.5, 'nặng thêm', 'nhẹ đi', 0, 't');
  add((midDraft(after) - midDraft(before)) * 100, 0.5, 'chìm thêm', 'nổi lên', 0, 'cm');
  const [was, is] = [isUnstable(before.gm), isUnstable(after.gm)];
  if (is) parts.push(was ? 'tàu vẫn mất ổn định' : 'tàu mất ổn định');
  else if (was) parts.push('tàu ổn định trở lại');
  else {
    add(after.gm - before.gm, 0.005, 'GM tăng', 'GM giảm', 2, 'm');
    if (Math.abs(after.heelDeg - before.heelDeg) >= 0.1) {
      parts.push(Math.abs(after.heelDeg) < 0.05 ? 'tàu thẳng lại' : `nghiêng ${after.heelDeg > 0 ? 'phải' : 'trái'} ${formatNumber(Math.abs(after.heelDeg), 1)}°`);
    }
  }
  const text = parts.join(', ') || 'gần như không đổi';
  return text[0].toUpperCase() + text.slice(1);
}
