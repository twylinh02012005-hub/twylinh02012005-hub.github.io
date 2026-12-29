import { BRIDGE, buildDisplayHull, FORECASTLE, PROPELLER_AXIS, PROPELLER_TOP } from '../../../services/containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../../../services/hull';
import { curveThrough, fairBow, fairDeckEdge, sheerLine, splineAround, type Point } from '../../../services/shipOutline';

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

/** Khối chữ nhật ở hình chiếu đứng: z tính từ giữa tàu, cao độ tính từ đường cơ bản. */
export function Block({ scale: { x, h }, z: [z0, z1], y: [y0, y1], fill, line = true }: {
  scale: Scale; z: [number, number]; y: [number, number]; fill: string; line?: boolean;
}) {
  return <rect x={x(z0)} y={h(y1)} width={x(z1) - x(z0)} height={h(y0) - h(y1)} fill={fill} stroke={line ? INK : 'none'} strokeWidth="1" strokeLinejoin="round" />;
}

/** Chân vịt, trục và bánh lái, cùng vị trí với mô hình 3D. Vẽ trước thân tàu để phần ăn vào vỏ được che. */
export function SternGear({ scale }: { scale: Scale }) {
  const { x, h } = scale;
  const propeller = -72.05;
  const rudder = -73.9;
  const radius = PROPELLER_TOP - PROPELLER_AXIS;
  const shape = (points: Point[]) => points.map(([z, height]) => `${x(z).toFixed(1)},${h(height).toFixed(1)}`).join(' ');
  return (
    <g stroke={INK} strokeWidth=".9" strokeLinejoin="round">
      <Block scale={scale} z={[rudder - 0.25, rudder + 0.25]} y={[5.8, 8.4]} fill="#39434d" />
      <polygon points={shape([[rudder - 0.98, 6.25], [rudder + 0.98, 6.25], [rudder + 0.8, 0.42], [rudder - 0.8, 0.42]])} fill="#7d93ab" />
      <polygon points={shape([[propeller, PROPELLER_AXIS + 0.4], [-65, PROPELLER_AXIS + 1.05], [-65, PROPELLER_AXIS - 1.05], [propeller, PROPELLER_AXIS - 0.4]])} fill="#52677d" />
      {[-1, 1].map((blade) => <ellipse key={blade} cx={x(propeller)} cy={h(PROPELLER_AXIS + blade * radius / 2)} rx="2.6" ry={(h(0) - h(radius)) / 2} fill="#e08a1e" />)}
      <rect x={x(propeller) - 3.4} y={h(PROPELLER_AXIS) - 2.8} width="6.8" height="5.6" rx="2" fill="#b86a10" />
    </g>
  );
}

/** Ống khói, lầu lái, lầu trước, cột radar và cột mũi, kích thước theo mô hình 3D. Vẽ trước thân tàu. */
export function Superstructure({ scale }: { scale: Scale }) {
  const { x, h } = scale;
  const { deckAt } = hullLines();
  const base = deckAt(BRIDGE.deckZ);
  const house = (z0: number, z1: number, h0: number, h1: number, fill: string, line = true) =>
    <Block scale={scale} z={[z0, z1]} y={[base + h0, base + h1]} fill={fill} line={line} />;
  const mast = 'stroke-slate-600 dark:stroke-slate-300';
  return <>
    {house(-67, -63, 0, 14.1, '#1f3550')}
    {house(-67.1, -62.9, 13.05, 14.1, '#e8e6df')}
    {house(-67.1, -62.9, 14.1, 15.1, '#14181d')}
    <line x1={x(-57)} x2={x(-57)} y1={h(base + 18.85)} y2={h(base + 12.7)} className={mast} strokeWidth="1.8" />
    <line x1={x(-58)} x2={x(-56)} y1={h(base + 17.6)} y2={h(base + 17.6)} className={mast} strokeWidth="2.4" />
    <Block scale={scale} z={[-56, -48]} y={[deckAt(-48) - 0.5, deckAt(-52) + 2.8]} fill="#eef2f6" />
    {house(-65.5, -54.5, -0.5, 9, '#f8fafc')}
    {[2.4, 5.1, 7.8].map((level) => Array.from({ length: 7 }, (_, i) =>
      <g key={`${level}-${i}`}>{house(-64.5 + i * 1.35, -63.6 + i * 1.35, level - 0.5, level + 0.5, '#475d74', false)}</g>))}
    {house(-61.5, -54.5, 8.9, 12.3, '#f8fafc')}
    {house(-61.6, -54.4, 10.55, 12.05, '#16222e', false)}
    {house(-61.9, -54.1, 12.3, 12.75, '#f8fafc')}
    <line x1={x(69)} x2={x(69)} y1={h(FORECASTLE.deckY + 8)} y2={h(FORECASTLE.deckY)} className={mast} strokeWidth="2" />
  </>;
}
