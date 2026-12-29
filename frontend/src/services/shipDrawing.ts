import { BRIDGE, buildDisplayHull, FORECASTLE, PROPELLER_AXIS } from './containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from './hull';
import { curveThrough, fairBow, fairDeckEdge, sheerLine, splineAround, type Point } from './shipOutline';

/** Nét vẽ các chi tiết trên thân tàu. */
export const INK = '#0b2239';
/** Vách ngang kín nước: trước phòng máy, giữa các hầm và vách chống va (z, m từ giữa tàu). */
export const BULKHEADS = [-45.7, -18.9, 7.9, 34.7, 61.5];
/** Tỷ lệ của bản vẽ: đổi vị trí dọc `z`, cao độ và khoảng cách từ tim tàu (m) sang px. */
export interface Scale {
  x: (z: number) => number;
  h: (height: number) => number;
  w: (y: number) => number;
}

interface HullLines {
  deck: Array<{ z: number; y: number; half: number }>;
  keel: Array<{ z: number; y: number }>;
  deckAt: (z: number) => number;
}
let lines: HullLines | undefined;

/** Mép boong và đường ki lấy từ vỏ tàu của mô hình 3D; vỏ không đổi nên chỉ dựng một lần. */
function hullLines(): HullLines {
  if (lines) return lines;
  const hull = buildDisplayHull();
  // Mỗi trạm của lưới vỏ là một vòng điểm; điểm cuối vòng ở mép boong, điểm giữa ở ki.
  const position = hull.geometry.getAttribute('position');
  const loop = 2 * HULL_SECTION_POINTS - 1;
  const at = (vertex: number) => ({ z: position.getZ(vertex), y: position.getY(vertex), half: Math.abs(position.getX(vertex)) });
  const stations = Array.from({ length: HULL_STATIONS }, (_, i) => i * loop);
  lines = {
    deck: stations.map((first) => at(first + loop - 1)),
    keel: stations.map((first) => at(first + HULL_SECTION_POINTS - 1)),
    deckAt: hull.deckYAt,
  };
  hull.geometry.dispose();
  return lines;
}

/** Góc lái ở mặt bằng lượn tròn chừng này (m). */
const QUARTER = 1.8;
/** Bề dày be chắn sóng vẽ trên mặt bằng, và con trạch thấp hơn mép boong (m). */
const BULWARK = 0.5;
const STRAKE_DROP = 0.9;

/** Đường bao trơn của thân tàu ở hình chiếu đứng và mặt bằng, dạng thuộc tính `d` của SVG. */
export function hullPaths({ x, h, w }: Scale) {
  const { deck, keel, deckAt } = hullLines();
  const side = ({ z, y }: { z: number; y: number }): Point => [x(z), h(y)];
  const at = ([a, b]: Point) => `${a.toFixed(2)} ${b.toFixed(2)}`;
  // Mép boong gãy góc ở bậc boong mũi, nên uốn cong riêng phần sau và phần trước bậc.
  const sheer = sheerLine(deck);
  const step = sheer.findIndex(({ z }) => z === FORECASTLE.z0) + 1;
  const main = sheer.slice(0, step).map(side);
  const rail = sheer.slice(step).map(side);
  const bottom = fairBow(keel, deck[deck.length - 1]).slice(0, -1).reverse().map(side);
  const edge = fairDeckEdge(deck);
  const around = (inset: number) => {
    const z0 = edge[0][0] + inset;
    const half = edge[0][1] - inset;
    const tip = edge[edge.length - 1][0] - 1.6 * inset;
    const starboard: Point[] = [[z0, half - QUARTER], [z0, half], ...edge.slice(1).map(([z, y]): Point => [Math.min(z, tip), Math.max(y - inset, 0.3)])];
    const points = [...starboard.map(([z, y]): Point => [x(z), w(-y)]), ...[...starboard].reverse().map(([z, y]): Point => [x(z), w(y)])];
    return `M${at(points[0])}${splineAround(points).map(([, control, to]) => `Q${at(control)} ${at(to)}`).join('')}Z`;
  };
  const strake = sheer.slice(0, step).map(({ z, y }) => side({ z, y: y - STRAKE_DROP }));
  return {
    profile: `M${at(main[0])}${curveThrough(main)}L${at(rail[0])}${curveThrough(rail)}L${at(bottom[0])}${curveThrough(bottom)}Z`,
    /** Con trạch chạy dọc dưới mép boong. */
    strake: `M${at(strake[0])}${curveThrough(strake)}`,
    plan: around(0),
    /** Mặt trong be chắn sóng. */
    bulwark: around(BULWARK),
    deckAt,
  };
}

/** Đường bao thân tàu ở hình chiếu đứng, nối thẳng qua các trạm (z, cao độ). */
export function profilePoints(): Point[] {
  const { deck, keel } = hullLines();
  return [...sheerLine(deck), ...fairBow(keel, deck[deck.length - 1]).slice(0, -1).reverse()].map(({ z, y }): Point => [z, y]);
}

/** Cao độ mép boong của vỏ dùng để vẽ. */
export const drawnDeckY = (z: number): number => hullLines().deckAt(z);

/** Khối chữ nhật ở hình chiếu đứng (z từ giữa tàu, cao độ từ đường cơ bản). `line: false` là ô kính, không kẻ viền. */
export interface SideBlock { z: [number, number]; y: [number, number]; fill: string; line?: boolean }

/** Ống khói, lầu trước, lầu lái, kích thước theo mô hình 3D. */
export function superstructure(): SideBlock[] {
  const base = drawnDeckY(BRIDGE.deckZ);
  const house = (z0: number, z1: number, h0: number, h1: number, fill: string, line?: boolean): SideBlock => ({ z: [z0, z1], y: [base + h0, base + h1], fill, line });
  return [
    house(-67, -63, 0, 14.1, '#1f3550'),
    house(-67.1, -62.9, 13.05, 14.1, '#e8e6df'),
    house(-67.1, -62.9, 14.1, 15.1, '#14181d'),
    { z: [-56, -48], y: [drawnDeckY(-48) - 0.5, drawnDeckY(-52) + 2.8], fill: '#eef2f6' },
    house(-65.5, -54.5, -0.5, 9, '#f8fafc'),
    ...[2.4, 5.1, 7.8].flatMap((level) => Array.from({ length: 7 }, (_, i) =>
      house(-64.5 + i * 1.35, -63.6 + i * 1.35, level - 0.5, level + 0.5, '#475d74', false))),
    house(-61.5, -54.5, 8.9, 12.3, '#f8fafc'),
    house(-61.6, -54.4, 10.55, 12.05, '#16222e', false),
    house(-61.9, -54.1, 12.3, 12.75, '#f8fafc'),
  ];
}

/** Cột radar có xà ngang và cột mũi: hai đầu nét (z, cao độ) và bề dày (px). */
export function masts(): { from: Point; to: Point; width: number }[] {
  const base = drawnDeckY(BRIDGE.deckZ);
  return [
    { from: [-57, base + 12.7], to: [-57, base + 18.85], width: 1.8 },
    { from: [-58, base + 17.6], to: [-56, base + 17.6], width: 2.4 },
    { from: [69, FORECASTLE.deckY], to: [69, FORECASTLE.deckY + 8], width: 2 },
  ];
}

/** Vị trí dọc của chân vịt; các góc bánh lái và trục chân vịt (z, cao độ). */
export const PROPELLER_Z = -72.05;
const RUDDER_Z = -73.9;
export const RUDDER_STOCK: SideBlock = { z: [RUDDER_Z - 0.25, RUDDER_Z + 0.25], y: [5.8, 8.4], fill: '#39434d' };
export const RUDDER: Point[] = [[RUDDER_Z - 0.98, 6.25], [RUDDER_Z + 0.98, 6.25], [RUDDER_Z + 0.8, 0.42], [RUDDER_Z - 0.8, 0.42]];
export const SHAFT: Point[] = [[PROPELLER_Z, PROPELLER_AXIS + 0.4], [-65, PROPELLER_AXIS + 1.05], [-65, PROPELLER_AXIS - 1.05], [PROPELLER_Z, PROPELLER_AXIS - 0.4]];

/** Tời neo và cọc bích trên mặt bằng: z, y (m từ tim), dài, rộng. */
export const DECK_GEAR = [
  [65.6, -3.6, 2.4, 2.6], [65.6, 3.6, 2.4, 2.6], [65.6, 0, 2.6, 2.4],
  [64.2, -7.4, 1.8, 0.7], [64.2, 7.4, 1.8, 0.7], [-68, -10.1, 1.8, 0.7], [-68, 10.1, 1.8, 0.7],
];

/** Thượng tầng nhìn từ trên, đối xứng qua tim tàu. */
export const DECK_HOUSES: { z: [number, number]; half: number; fill: string }[] = [
  { z: [-56, -48], half: 8, fill: '#dfe5ea' },
  { z: [-65.5, -54.5], half: 10, fill: '#f8fafc' },
  { z: [-61.5, -54.5], half: 12.25, fill: '#ffffff' },
  { z: [-55.6, -54.5], half: 12.25, fill: '#16222e' },
  { z: [-67, -63], half: 3, fill: '#33475e' },
];
