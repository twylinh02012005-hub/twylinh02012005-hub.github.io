import { formatFixed, formatNumber } from '../utils/math';
import { isUnstable, UNSTABLE_LABEL } from './loadingStability';

/** Phần trạng thái tải cần để nói tàu thay đổi ra sao. */
export interface ShipState { displacement: number; draftStern: number; draftBow: number; gm: number; heelDeg: number }

/** Mớn giữa tàu, cùng số với thẻ Mớn giữa ở bảng Trạng thái tải. */
export const midDraft = ({ draftStern, draftBow }: Pick<ShipState, 'draftStern' | 'draftBow'>): number => (draftStern + draftBow) / 2;

/** Mức đổi giữa hai trị đã làm tròn như khi hiện lên, để người đọc trừ hai số trên màn hình ra đúng mức đổi ghi bên cạnh. */
export function shownChange(before: number, after: number, digits: number): number {
  const scale = 10 ** digits;
  return (Math.round(after * scale) - Math.round(before * scale)) / scale;
}

/** Độ chúi viết bằng lời, không dùng dấu âm dương. */
export const trimText = (trimByStern: number): string =>
  Math.abs(trimByStern) < 0.005 ? 'Cân bằng' : `Chúi ${trimByStern > 0 ? 'lái' : 'mũi'} ${formatFixed(Math.abs(trimByStern), 2)} m`;

/** Góc nghiêng viết bằng lời. Mất ổn định thì không có góc cân bằng. */
export const heelText = ({ gm, heelDeg }: Pick<ShipState, 'gm' | 'heelDeg'>): string =>
  isUnstable(gm) ? UNSTABLE_LABEL : Math.abs(heelDeg) < 0.05 ? 'Không nghiêng' : `Nghiêng ${heelDeg > 0 ? 'phải' : 'trái'} ${formatFixed(Math.abs(heelDeg), 1)}°`;

/** Câu ngắn nói thao tác làm tàu thay đổi ra sao, vd. "Nặng thêm 14 t, chìm thêm 1 cm, GM giảm 0,02 m". Bỏ qua các mức quá nhỏ để thấy. */
export function describeChange(before: ShipState, after: ShipState): string {
  const parts: string[] = [];
  const add = (change: number, least: number, up: string, down: string, digits: number, unit: string) => {
    if (Math.abs(change) >= least) parts.push(`${change > 0 ? up : down} ${formatNumber(Math.abs(change), digits)} ${unit}`);
  };
  add(shownChange(before.displacement, after.displacement, 1), 0.5, 'nặng thêm', 'nhẹ đi', 1, 't');
  add(shownChange(midDraft(before), midDraft(after), 2) * 100, 0.5, 'chìm thêm', 'nổi lên', 0, 'cm');
  const [was, is] = [isUnstable(before.gm), isUnstable(after.gm)];
  if (is) parts.push(was ? 'tàu vẫn mất ổn định' : 'tàu mất ổn định');
  else if (was) parts.push('tàu ổn định trở lại');
  else {
    add(shownChange(before.gm, after.gm, 2), 0.005, 'GM tăng', 'GM giảm', 2, 'm');
    if (shownChange(before.heelDeg, after.heelDeg, 1)) {
      parts.push(Math.abs(after.heelDeg) < 0.05 ? 'tàu thẳng lại' : `nghiêng ${after.heelDeg > 0 ? 'phải' : 'trái'} ${formatNumber(Math.abs(after.heelDeg), 1)}°`);
    }
  }
  const text = parts.join(', ') || 'gần như không đổi';
  return text[0].toUpperCase() + text.slice(1);
}
