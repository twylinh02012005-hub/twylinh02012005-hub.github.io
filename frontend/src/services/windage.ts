import { FEEDER_DEPTH, FEEDER_LOA } from './shipConstants';
import { BAY_CENTERS, CONT_40, ROWS, stackHeight, TIER_PITCH, type CargoContainer } from './stowage';
import type { WindItem } from '../types/ship';

/** Mặt hứng gió theo QCVN 21:2025/BGTVT, Mục II, Phần 10, 1.4.6. */

type DeckHeight = (z: number) => number;

/** Thượng tầng/ống khói/mũi: diện tích hứng gió cố định (m², tâm cao so với boong). */
const FIXED_WIND: Array<{ label: string; area: number; aboveDeck: number; z: number }> = [
  { label: 'Thượng tầng & lầu lái', area: 16 * 15, aboveDeck: 7.5, z: -52 },
  { label: 'Ống khói', area: 6 * 5, aboveDeck: 17.5, z: -58 },
  { label: 'Thành mũi (forecastle)', area: 12 * 2.4, aboveDeck: 1.2, z: 66 },
];
const HATCH_COAMING_H = 1.65;
const HATCH_TOTAL_LENGTH = 4 * 26.4;
/** Lan can, dây chằng và vật nhỏ: tăng diện tích 5%, mômen tĩnh 10% (1.4.6-1). */
const SMALL_AREA = 0.05;
const SMALL_MOMENT = 0.1;

const total = (items: WindItem[]) => {
  const area = items.reduce((s, i) => s + i.area, 0);
  return { area, centroid: items.reduce((s, i) => s + i.area * i.centroid, 0) / Math.max(area, 1e-9) };
};

function shipItems(deckYAt: DeckHeight, draft: number): WindItem[] {
  const freeboard = Math.max(FEEDER_DEPTH - draft, 0);
  return [
    { kind: 'hull', label: 'Mạn khô thân tàu', area: FEEDER_LOA * freeboard, centroid: draft + freeboard / 2 },
    { kind: 'hatch', label: 'Thành & nắp miệng hầm', area: HATCH_TOTAL_LENGTH * HATCH_COAMING_H, centroid: FEEDER_DEPTH + HATCH_COAMING_H / 2 },
    ...FIXED_WIND.map(({ label, area, aboveDeck, z }) => ({ kind: 'structure' as const, label, area, centroid: deckYAt(z) + aboveDeck })),
  ];
}

/** Các bề mặt liên tục của thân tàu và thượng tầng, chưa kể hàng. */
export const shipWindage = (deckYAt: DeckHeight, draft: number) => total(shipItems(deckYAt, draft));

/** Hàng trên boong tính như thành liên tục: khe giữa hai chồng cạnh nhau cũng hứng gió, tới chiều cao chồng thấp hơn. */
function deckCargo(containers: CargoContainer[], deckYAt: DeckHeight): WindItem | null {
  const heights = BAY_CENTERS.map((_, bay) => {
    let tiers = 0;
    for (let row = 0; row < ROWS; row += 1) tiers = Math.max(tiers, stackHeight(containers, bay, row, 'deck'));
    return tiers * TIER_PITCH;
  });
  const walls = heights.flatMap((h, bay) => {
    const z = BAY_CENTERS[bay];
    const next = BAY_CENTERS[bay + 1];
    const wall = { z, length: CONT_40.l, h };
    return next === undefined ? [wall] : [wall, { z: (z + next) / 2, length: next - z - CONT_40.l, h: Math.min(h, heights[bay + 1]) }];
  }).filter((wall) => wall.h > 0);
  if (!walls.length) return null;
  const sum = total(walls.map(({ z, length, h }) => ({
    kind: 'deckCargo', label: '', area: length * h, centroid: deckYAt(z) + HATCH_COAMING_H + h / 2,
  })));
  return { kind: 'deckCargo', label: 'Chồng container trên boong', ...sum };
}

/**
 * Diện tích hứng gió A và cao độ tâm của nó so với đường cơ bản.
 * `minDraft`: mớn nhỏ nhất của tàu. Phần vật nhỏ tính một lần ở mớn này nên không đổi theo trạng thái tải.
 */
export function windProfile(
  containers: CargoContainer[],
  deckYAt: DeckHeight,
  draft: number,
  minDraft: number,
): { items: WindItem[]; area: number; centroid: number } {
  const ship = shipWindage(deckYAt, minDraft);
  const cargo = deckCargo(containers, deckYAt);
  const items: WindItem[] = [
    ...shipItems(deckYAt, draft),
    ...(cargo ? [cargo] : []),
    { kind: 'small', label: 'Lan can, dây chằng, vật nhỏ', area: SMALL_AREA * ship.area, centroid: (SMALL_MOMENT / SMALL_AREA) * ship.centroid },
  ];
  return { items, ...total(items) };
}
