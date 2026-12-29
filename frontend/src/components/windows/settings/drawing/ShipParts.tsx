import { BRIDGE, FORECASTLE, PROPELLER_AXIS, PROPELLER_TOP } from '../../../../services/containerShip';
import type { Point } from '../../../../services/shipOutline';
import { FEEDER_DEPTH, FEEDER_LPP } from '../../../../services/shipConstants';
import { drawnDeckY, INK, type Scale } from './shipDrawing';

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
  const base = drawnDeckY(BRIDGE.deckZ);
  const house = (z0: number, z1: number, h0: number, h1: number, fill: string, line = true) =>
    <Block scale={scale} z={[z0, z1]} y={[base + h0, base + h1]} fill={fill} line={line} />;
  const mast = 'stroke-slate-600 dark:stroke-slate-300';
  return <>
    {house(-67, -63, 0, 14.1, '#1f3550')}
    {house(-67.1, -62.9, 13.05, 14.1, '#e8e6df')}
    {house(-67.1, -62.9, 14.1, 15.1, '#14181d')}
    <line x1={x(-57)} x2={x(-57)} y1={h(base + 18.85)} y2={h(base + 12.7)} className={mast} strokeWidth="1.8" />
    <line x1={x(-58)} x2={x(-56)} y1={h(base + 17.6)} y2={h(base + 17.6)} className={mast} strokeWidth="2.4" />
    <Block scale={scale} z={[-56, -48]} y={[drawnDeckY(-48) - 0.5, drawnDeckY(-52) + 2.8]} fill="#eef2f6" />
    {house(-65.5, -54.5, -0.5, 9, '#f8fafc')}
    {[2.4, 5.1, 7.8].map((level) => Array.from({ length: 7 }, (_, i) =>
      <g key={`${level}-${i}`}>{house(-64.5 + i * 1.35, -63.6 + i * 1.35, level - 0.5, level + 0.5, '#475d74', false)}</g>))}
    {house(-61.5, -54.5, 8.9, 12.3, '#f8fafc')}
    {house(-61.6, -54.4, 10.55, 12.05, '#16222e', false)}
    {house(-61.9, -54.1, 12.3, 12.75, '#f8fafc')}
    <line x1={x(69)} x2={x(69)} y1={h(FORECASTLE.deckY + 8)} y2={h(FORECASTLE.deckY)} className={mast} strokeWidth="2" />
  </>;
}

/** Vị trí tời neo và cọc bích trên mặt bằng: z, y (m từ tim), dài, rộng. */
const DECK_GEAR = [
  [65.6, -3.6, 2.4, 2.6], [65.6, 3.6, 2.4, 2.6], [65.6, 0, 2.6, 2.4],
  [64.2, -7.4, 1.8, 0.7], [64.2, 7.4, 1.8, 0.7], [-68, -10.1, 1.8, 0.7], [-68, 10.1, 1.8, 0.7],
];
const AFT_RAIL = { from: -74.6, to: -67.4, height: 1.1, post: 1.2 };

/** Lan can boong lái, vẽ trước thân tàu. */
export function AftRail({ scale: { x, h } }: { scale: Scale }) {
  const { from, to, height, post } = AFT_RAIL;
  const posts = Array.from({ length: Math.round((to - from) / post) + 1 }, (_, i) => from + i * post);
  const line = (z0: number, h0: number, z1: number, h1: number) => `M${x(z0).toFixed(1)} ${h(drawnDeckY(z0) + h0).toFixed(1)}L${x(z1).toFixed(1)} ${h(drawnDeckY(z1) + h1).toFixed(1)}`;
  return <path d={posts.map((z) => line(z, 0, z, height)).join('') + line(from, height, to, height) + line(from, height / 2, to, height / 2)}
    fill="none" strokeWidth="1" className="stroke-slate-600 dark:stroke-slate-300" />;
}

/**
 * Chi tiết trên mặt vỏ ở hình chiếu đứng: con trạch, mặt boong mũi (nét khuất), thước mớn mũi và lái, neo mạn phải.
 * `line`: màu nét hợp với nền thân tàu. `strake`: đường con trạch từ `hullPaths`.
 * `withAnchor`: bản vẽ két bỏ neo vì neo che mất két mũi.
 */
export function HullTrim({ scale: { x, h }, strake, line, withAnchor = true }: { scale: Scale; strake: string; line: string; withAnchor?: boolean }) {
  const marks = ([[71.6, 6], [-71.5, 9]] as const).flatMap(([z, from]) =>
    Array.from({ length: 12 - from }, (_, i) => `M${x(z).toFixed(1)} ${h(from + i).toFixed(1)}h${(from + i) % 2 ? 4 : 7}`)).join('');
  const anchor = { x: x(64.6), y: h(FEEDER_DEPTH - 1.5) };
  return (
    <g fill="none" stroke={line} pointerEvents="none">
      <path d={strake} strokeWidth="1.3" strokeOpacity=".75" />
      <path d={`M${x(FORECASTLE.z0)} ${h(FORECASTLE.deckY)}H${x(74.6)}`} strokeWidth="1" strokeOpacity=".7" strokeDasharray="5 3" />
      <path d={marks} strokeWidth="1.1" strokeOpacity=".85" />
      {withAnchor && <g transform={`translate(${anchor.x} ${anchor.y})`} strokeLinecap="round" strokeLinejoin="round">
        <circle r="3.6" fill={INK} strokeWidth="1.3" />
        <path d="M0 1V12M-5.5 8.5Q-5 13 0 13Q5 13 5.5 8.5" stroke={INK} strokeWidth="2.2" />
      </g>}
    </g>
  );
}

/** Tời neo, cọc bích và vách boong mũi ở mặt bằng. */
export function DeckGear({ scale: { x, w } }: { scale: Scale }) {
  const half = 10.7;
  return (
    <g stroke={INK} strokeWidth=".9" pointerEvents="none">
      <path d={`M${x(FORECASTLE.z0)} ${w(-half)}V${w(half)}`} className="stroke-[#0b2239] dark:stroke-slate-300" strokeWidth="1.3" />
      {DECK_GEAR.map(([z, y, length, breadth]) => (
        <rect key={`${z}${y}`} x={x(z - length / 2)} y={w(y - breadth / 2)} width={x(length) - x(0)} height={w(breadth) - w(0)} rx="1" fill="#7d93ab" />
      ))}
    </g>
  );
}

/** Thước dọc tàu tính từ đường vuông góc lái, vạch cách 10 m; `y`: vị trí trên bản vẽ (px). */
export function StationScale({ scale: { x }, y }: { scale: Scale; y: number }) {
  const at = (station: number) => x(station - FEEDER_LPP / 2);
  const stations = Array.from({ length: FEEDER_LPP / 10 + 1 }, (_, i) => i * 10);
  return (
    <g className="stroke-slate-500 dark:stroke-slate-400" pointerEvents="none">
      <path d={`M${at(0)} ${y}H${at(FEEDER_LPP)}${stations.map((s) => `M${at(s)} ${y}v${s % 20 ? 4 : 7}`).join('')}`} fill="none" strokeWidth="1" />
      <g stroke="none" textAnchor="middle" fontSize="11" fontWeight="500" className="fill-slate-600 dark:fill-slate-300">
        {stations.filter((s) => s % 20 === 0).map((s) => <text key={s} x={at(s)} y={y + 18}>{s === 0 ? 'AP' : s === FEEDER_LPP ? 'FP' : `${s} m`}</text>)}
      </g>
    </g>
  );
}
