import type { CargoBox } from '../../../../services/arrangementCargo';
import { cargoZ, CONT_40, ROW_PITCH, rowCenterX } from '../../../../services/stowage';
import { hullPaths, type Scale } from '../../../../services/shipDrawing';

// Bản vẽ đúng tỷ lệ: cùng số px mỗi mét cho chiều dài, chiều cao và chiều rộng.
export const S = 5.6;
export const VIEW_W = 1034;
/** Hết mặt nước, rồi tới đường kích thước đứng ở mép phải. */
export const WATER_W = 980;
export const DIMENSION_X = 996;
/** Chừa bên trái đủ chỗ cho nhãn mớn nước. */
export const X = (z: number) => 106 + (z + 75) * S;
const BASE_Y = 268;
export const H = (height: number) => BASE_Y - height * S;
export const PLAN_Y = 104;
/** Mạn trái ở trên, mạn phải ở dưới. */
export const W = (y: number) => PLAN_Y + y * S;
/** Mặt nắp hầm cao hơn mép boong (m). */
export const HATCH_TOP = 1.65;
export const rowY = (row: number) => W(rowCenterX(row) - ROW_PITCH / 2) + 0.4;
export const ROW_H = ROW_PITCH * S - 0.8;
export const SCALE: Scale = { x: X, h: H, w: W };

let paths: ReturnType<typeof hullPaths> | undefined;
/** Đường bao thân tàu ở tỷ lệ của bản vẽ này; chỉ dựng một lần. */
export const outline = () => (paths ??= hullPaths(SCALE));

/** Vị trí ngang và chiều dài của ô hàng: cả bay 40 ft hoặc một nửa bay 20 ft. */
export const span = ({ bay, half }: Pick<CargoBox, 'bay' | 'half'>) => {
  const length = half ? CONT_40.l / 2 - 0.1 : CONT_40.l;
  return { x: X(cargoZ({ bay, half, feet: half ? 20 : 40 }) - length / 2), width: length * S };
};
/** Ô chưa có hàng: nét đứt mờ cho biết sức chứa. */
export const EMPTY = { fill: 'none', className: 'stroke-slate-400', strokeOpacity: 0.6, strokeWidth: 0.8, strokeDasharray: '3 3', rx: 1 } as const;
