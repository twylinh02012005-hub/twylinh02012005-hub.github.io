import { buildDisplayHull, FORECASTLE } from '../../../../services/containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../../../../services/hull';
import { curveThrough, fairBow, fairDeckEdge, sheerLine, splineAround, type Point } from '../../../../services/shipOutline';

/** Nét vẽ các chi tiết trên thân tàu. */
export const INK = '#0b2239';
/** Vách ngang kín nước: trước phòng máy, giữa các hầm và vách chống va (z, m từ giữa tàu). */
export const BULKHEADS = [-45.7, -18.9, 7.9, 34.7, 61.5];
/** Đường bao thân tàu, vẽ sau cùng để nét không bị két hay hàng che. */
export const HULL_LINE = { fill: 'none', className: 'stroke-[#0b2239] dark:stroke-slate-300', strokeWidth: 2.2, strokeLinejoin: 'round', pointerEvents: 'none' } as const;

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
  const plan = [...edge.map(([z, half]): Point => [x(z), w(-half)]), ...[...edge].reverse().map(([z, half]): Point => [x(z), w(half)])];
  return {
    profile: `M${at(main[0])}${curveThrough(main)}L${at(rail[0])}${curveThrough(rail)}L${at(bottom[0])}${curveThrough(bottom)}Z`,
    plan: `M${at(plan[0])}${splineAround(plan).map(([, control, to]) => `Q${at(control)} ${at(to)}`).join('')}Z`,
    deckAt,
  };
}

/** Cao độ mép boong của vỏ dùng để vẽ. */
export const drawnDeckY = (z: number): number => hullLines().deckAt(z);
