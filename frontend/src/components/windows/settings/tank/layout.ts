import type { TankGroup } from '../../../../services/tanks';
import { FEEDER_LPP } from '../../../../services/shipConstants';
import { hullPaths, type Scale } from '../../../../services/shipDrawing';

/** Tỷ lệ bản vẽ (px trên mỗi mét): chiều dài, chiều cao và chiều rộng. Cao và rộng phóng lớn hơn để đọc được két mỏng. */
export const SX = 6;
export const SY = 7;
export const SB = 7.4;
export const VIEW_W = 960;
export const px = (z: number) => VIEW_W / 2 - 8 + z * SX;
/** Vị trí dọc tính từ đường vuông góc lái (AP), như số liệu két. */
export const ap = (lcg: number) => px(lcg - FEEDER_LPP / 2);

/** Đường cơ bản trong hình chiếu đứng, đủ chỗ cho cột radar phía trên. */
const PROFILE_BASE = 238;
export const PROFILE_H = 268;
export const py = (height: number) => PROFILE_BASE - height * SY;
export const PLAN_CENTER = 100;
export const PLAN_H = 200;
/** Mạn phải (y > 0) ở dưới. */
export const by = (y: number) => PLAN_CENTER + y * SB;

export const TANK_COLOR: Record<TankGroup, string> = {
  'Nước dằn': '#2f9bd1',
  'Nhiên liệu': '#b8693a',
  'Nước ngọt': '#2aa798',
  'Khác': '#8b6fd1',
};
export const HULL_CLASS = 'fill-[#dfe7f0] stroke-[#0b2239] dark:fill-slate-700 dark:stroke-slate-300';

export const SCALE: Scale = { x: px, h: py, w: by };
let paths: ReturnType<typeof hullPaths> | undefined;
/** Đường bao thân tàu ở tỷ lệ của bản vẽ két; chỉ dựng một lần. */
export const outline = () => (paths ??= hullPaths(SCALE));
