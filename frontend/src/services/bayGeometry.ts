import { buildFeederHull } from './containerShip';
import type { SmoothHull } from './hull';
import { tierCapacity } from './autoStow';
import {
  cargoZ, HOLD_TANK_TOP_Y, holdSlotFits, ROW_PITCH, rowCenterX, rowsForTier, TIER_PITCH, type BayHalf, type CargoZone,
} from './stowage';

// Hình học của sơ đồ mặt cắt bay, đơn vị px của khung vẽ.
// Trình bày theo mẫu Lasan: ô dẹt 26 × 19, mỗi hàng 28 px, mỗi tầng 21 px. Vỏ tàu vẽ theo cùng hệ số.
const PITCH_X = 28;
const PITCH_Y = 21;
export const CELL_W = PITCH_X - 2;
export const CELL_H = PITCH_Y - 2;
const SCALE_X = PITCH_X / ROW_PITCH;     // px trên mỗi mét ngang
const SCALE_Y = PITCH_Y / TIER_PITCH;    // px trên mỗi mét đứng
export const VIEW_W = 322;
const CENTER_X = 174;                    // đường tâm tàu
const HEAD_H = 19;                       // dòng số hiệu hàng
const DECK_GAP = 12;                     // khoảng tách hàng boong khỏi miệng hầm để dễ nhìn
const HATCH_TOP = 1.65;                  // mặt nắp hầm tính từ boong (m), như mô hình 3D

/** Hoành độ của một điểm cách đường tâm tàu `meters`, dương về mạn phải. */
export const sectionX = (meters: number) => CENTER_X + meters * SCALE_X;
/** Mép trái ô của hàng ngang `row`. */
export const cellLeft = (row: number) => sectionX(rowCenterX(row)) - CELL_W / 2;

let hull: ReturnType<typeof buildFeederHull> | undefined;
const feederHull = () => (hull ??= buildFeederHull());

export interface VerticalScale {
  /** Tung độ của một điểm ở độ cao tính từ đường cơ bản (m). */
  py: (height: number) => number;
  /** Đáy hàng boong. */
  deckBottom: number;
  /** Dòng tổng tải từng chồng. */
  sumY: Record<CargoZone, number>;
  viewH: number;
}

/** Trục đứng cùng tỷ lệ cho mọi bay, bắt đầu ngay trên tầng boong cao nhất được vẽ. */
export function verticalScale(bay: number, deckTiers: number): VerticalScale {
  const { deckYAt } = feederHull();
  const hatchTop = Math.max(...(['bow', 'stern'] as const).map((half) => deckYAt(cargoZ({ bay, half, feet: 20 })))) + HATCH_TOP;
  const deckBottom = HEAD_H + deckTiers * PITCH_Y;
  const py = (height: number) => deckBottom + DECK_GAP + (hatchTop - height) * SCALE_Y;
  const keel = py(0);
  return { py, deckBottom, sumY: { deck: keel + 14, hold: keel + 27 }, viewH: keel + 32 };
}

/** Mép trên của ô: hàng boong xếp từ nắp hầm lên, hàng hầm theo đáy hầm của mô hình 3D. */
export const cellTop = ({ py, deckBottom }: VerticalScale, zone: CargoZone, tier: number): number =>
  zone === 'deck' ? deckBottom - (tier + 1) * PITCH_Y + 1 : py(HOLD_TANK_TOP_Y + tier * TIER_PITCH) - CELL_H;

/** Ô nằm trong biên dạng thân tàu: tầng boong trên hẹp dần, hầm theo bảng lọt vỏ tàu của nửa bay. */
export function cellInside(bay: number, half: BayHalf, zone: CargoZone, row: number, tier: number): boolean {
  if (zone === 'hold') return holdSlotFits(bay, row, tier, half);
  const [first, last] = rowsForTier(bay, zone, tier);
  return row >= first && row <= last;
}

// Nửa bề rộng vỏ theo độ cao tại một mặt cắt; vỏ tàu không đổi nên chỉ tính một lần. Chia dày ở đáy để hông tàu cong trơn.
const sides = new Map<number, (readonly [height: number, half: number])[]>();
function hullSide(section: SmoothHull, z: number) {
  let side = sides.get(z);
  if (!side) {
    const deckH = section.deckYAt(z);
    const keel = section.sectionAt(z, 0).keel;
    side = Array.from({ length: 49 }, (_, i) => {
      const h = keel + .01 + (deckH - keel - .01) * (i / 48) ** 2;
      return [h, section.sectionAt(z, h).halfBreadth] as const;
    });
    sides.set(z, side);
  }
  return side;
}

/** Đường vỏ tàu và miệng hầm của mặt cắt giữa nửa bay. */
export function sectionShape(bay: number, half: BayHalf, scale: VerticalScale) {
  const { py } = scale;
  const z = cargoZ({ bay, half, feet: 20 });
  const section = feederHull();
  const deckH = section.deckYAt(z);
  // Vỏ tàu từ ki thật của mặt cắt lên mép boong, như mô hình 3D.
  const side = hullSide(section, z);
  const points = [...side.map(([h, b]) => [h, -b] as const).reverse(), ...side];
  const outline = points.map(([h, b]) => sectionX(b) + ',' + py(h)).join(' ');
  const opening = section.openings.find((o) => z >= o.z0 && z <= o.z1);
  // Hình vẽ: vỏ tàu thật, hai mạn kéo tiếp theo độ loe tới trên tầng hầm cao nhất để viền không cắt ngang ô.
  const rimY = Math.min(py(deckH), cellTop(scale, 'hold', tierCapacity(bay, 'hold') - 1) - 4);
  const [lowH, lowB] = side[side.length - 4];
  const deckHalf = side[side.length - 1][1];
  const flare = (deckHalf - lowB) * SCALE_X / ((deckH - lowH) * SCALE_Y);
  const rim = deckHalf * SCALE_X + flare * (py(deckH) - rimY);
  const [deckFirst, deckLast] = rowsForTier(bay, 'deck', 0);
  const hatchHalf = (opening?.halfAt(z) ?? 0) * SCALE_X;
  return {
    z,
    /** Vỏ tàu thật, dùng để cắt hàng nằm ngoài biên dạng. */
    outline,
    /** Vỏ tàu để vẽ, mạn kéo cao hơn mép boong. */
    shape: [`${CENTER_X - rim},${rimY}`, outline, `${CENTER_X + rim},${rimY}`].join(' '),
    /** Miệng hầm, từ mép trên khung vẽ xuống mép boong. */
    hatch: { x: CENTER_X - hatchHalf, width: 2 * hatchHalf, height: py(deckH) },
    hatchCover: { x1: cellLeft(deckFirst) - 3, x2: cellLeft(deckLast) + CELL_W + 3 },
  };
}
