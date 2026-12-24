import { useId, useMemo } from 'react';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { buildDisplayHull, FEEDER_LPP } from '../../../services/containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../../../services/hull';
import { cargoZ, CONT_40, containerCenterHeight, planColor, rowCenterX, type CargoContainer } from '../../../services/stowage';
import { TANK_GEOMETRY, TANKS, type TankGroup, type TankSpec } from '../../../services/tanks';
import { fairBow, sheerLine } from './fairBow';
import { formatNumber } from '../../../utils/math';

/** Tỷ lệ bản vẽ (px trên mỗi mét): chiều dài, chiều cao và chiều rộng. Cao và rộng phóng lớn hơn để đọc được két mỏng. */
const SX = 6;
const SY = 7;
const SB = 7.4;
const VIEW_W = 960;
const HALF_L = FEEDER_LPP / 2;
const px = (z: number) => VIEW_W / 2 - 8 + z * SX;
/** Vị trí dọc tính từ đường vuông góc lái (AP), như số liệu két. */
const ap = (lcg: number) => px(lcg - HALF_L);

const PROFILE_BASE = 208;                 // đường cơ bản trong hình chiếu đứng
const PROFILE_H = 216;
const py = (height: number) => PROFILE_BASE - height * SY;
const PLAN_CENTER = 100;
const PLAN_H = 200;
const by = (y: number) => PLAN_CENTER + y * SB;   // mạn phải (y > 0) ở dưới

const COLOR: Record<TankGroup, string> = {
  'Nước dằn': '#2f9bd1',
  'Nhiên liệu': '#b8693a',
  'Nước ngọt': '#2aa798',
  'Khác': '#8b6fd1',
};

interface Extent { from: number; to: number }
interface Place {
  /** Dọc tàu, m từ AP. */
  x: Extent;
  /** Ngang tàu, m từ tim, dương về mạn phải. */
  y?: Extent;
  /** Cao độ, m từ đường cơ bản. Không có thì két không vẽ ở hình chiếu đứng. */
  h?: Extent;
}
const span = (from: number, to: number): Extent => ({ from, to });

/** Két phòng máy: vị trí quy ước để các két không vẽ chồng lên nhau. */
const MACHINERY: Record<string, Place> = {
  'fw-p': { x: span(5, 11), y: span(-10.3, -3.7) },
  'fw-s': { x: span(5, 11), y: span(3.7, 10.3), h: span(2.5, 8.3) },
  'do-p': { x: span(12.6, 18.4), y: span(-10.7, -5.3) },
  'do-s': { x: span(12.6, 18.4), y: span(5.3, 10.7), h: span(1.8, 7) },
  'fo-p': { x: span(19, 24.4), y: span(-11.1, -2.9) },
  'fo-s': { x: span(19, 24.4), y: span(2.9, 11.1), h: span(1.8, 8.3) },
  'fo-service': { x: span(12.6, 18.4), y: span(-5, -1.8), h: span(9, 11.8) },
  'do-service': { x: span(12.6, 18.4), y: span(-1.6, 1.6) },
  'fw-service': { x: span(12.6, 18.4), y: span(1.8, 5), h: span(12, 14.2) },
  luboil: { x: span(19, 24.4), y: span(-2.6, -0.1), h: span(0.1, 1.7) },
  sludge: { x: span(19, 24.4), y: span(0.1, 2.6) },
  bilge: { x: span(5, 11), y: span(-3.4, -0.1) },
  sewage: { x: span(5, 11), y: span(0.1, 3.4), h: span(9, 11.2) },
};

function placeOf(tank: TankSpec): Place {
  const own = MACHINERY[tank.id];
  if (own) return own;
  const geo = TANK_GEOMETRY[tank.id];
  const x = span(geo.lcgFromAP - geo.length / 2, geo.lcgFromAP + geo.length / 2);
  const h = span(geo.bottom, geo.bottom + geo.height);
  const port = geo.tcg < 0;
  const mirror = (e: Extent) => (port ? span(-e.to, -e.from) : e);
  if (tank.id === 'aftpeak') return { x: span(x.from, 4.8), y: span(-5, 5), h };
  if (tank.id === 'forepeak') return { x: span(131.6, x.to), y: span(-7, 7), h };
  // Két đỉnh mạn nằm ngay trên két mạn, nên ở mặt bằng vẽ dạt ra phía mạn.
  if (tank.id.startsWith('wing')) return { x, y: mirror(span(10.6, 12.5)), h: port ? undefined : h };
  if (tank.id.startsWith('sb')) return { x, y: mirror(span(8.65, /[23]$/.test(tank.id) ? 10.6 : 12.5)), h: port ? undefined : h };
  return { x, y: span(-geo.breadth / 2, geo.breadth / 2), h };
}

const CODES: Record<string, string> = {
  aftpeak: 'LÁI', forepeak: 'MŨI', 'fo-service': 'FO-TN', 'do-service': 'DO-TN', 'fw-service': 'FW-TN',
  luboil: 'LO', sludge: 'CẶN', bilge: 'BILGE', sewage: 'THẢI',
};
export const tankCode = (id: string) => CODES[id] ?? id.toUpperCase();

let outlines: { profile: string; plan: string; deckAt: (z: number) => number } | undefined;

/** Đường bao thân tàu lấy từ vỏ tàu của mô hình 3D. */
function hullOutlines() {
  if (outlines) return outlines;
  const hull = buildDisplayHull();
  // Mỗi trạm của lưới vỏ là một vòng điểm; điểm cuối vòng ở mép boong, điểm giữa ở ki.
  const position = hull.geometry.getAttribute('position');
  const loop = 2 * HULL_SECTION_POINTS - 1;
  const at = (vertex: number) => ({ z: position.getZ(vertex), y: position.getY(vertex), half: Math.abs(position.getX(vertex)) });
  const stations = Array.from({ length: HULL_STATIONS }, (_, i) => i * loop);
  const deck = stations.map((first) => at(first + loop - 1));
  const keel = stations.map((first) => at(first + HULL_SECTION_POINTS - 1));
  const path = (points: Array<[number, number]>) => points.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  outlines = {
    profile: path([
      ...sheerLine(deck).map(({ z, y }): [number, number] => [px(z), py(y)]),
      ...fairBow(keel, deck[deck.length - 1]).reverse().map(({ z, y }): [number, number] => [px(z), py(y)]),
    ]),
    plan: path([
      ...deck.map(({ z, half }): [number, number] => [px(z), by(-half)]),
      ...[...deck].reverse().map(({ z, half }): [number, number] => [px(z), by(half)]),
    ]),
    deckAt: hull.deckYAt,
  };
  return outlines;
}

/** Container nhìn từ mạn phải: mỗi ô bay và tầng lấy container ngoài cùng phía mạn phải. */
function outermost(containers: CargoContainer[]) {
  const seen = new Map<string, CargoContainer>();
  for (const c of containers) {
    const key = [c.bay, c.zone, c.tier, c.feet === 20 ? c.half : 'full'].join();
    const other = seen.get(key);
    if (!other || rowCenterX(c.row) > rowCenterX(other.row)) seen.set(key, c);
  }
  return [...seen.values()];
}

interface Props {
  fills: Map<string, number>;
  selected: string;
  onSelect: (id: string) => void;
}

export function TankDiagram({ fills, selected, onSelect }: Props) {
  const { containers, colorBy } = useCalmStowage();
  const hull = hullOutlines();
  const clip = useId().replace(/:/g, '');
  const cargo = useMemo(() => outermost(containers), [containers]);
  // Vẽ két đang chọn sau cùng để khung đỏ không bị két bên cạnh che.
  const tanks = [...TANKS].sort((a, b) => Number(a.id === selected) - Number(b.id === selected));

  function tankShape(tank: TankSpec, view: 'profile' | 'plan') {
    const { x, y, h } = placeOf(tank);
    const across = view === 'profile' ? h : y;
    if (!across) return null;
    const left = ap(x.from);
    const width = (x.to - x.from) * SX;
    const top = view === 'profile' ? py(across.to) : by(across.from);
    const height = (across.to - across.from) * (view === 'profile' ? SY : SB);
    const fill = fills.get(tank.id);
    const active = tank.id === selected;
    const percent = fill === undefined ? '' : `${formatNumber(fill * 100, 0)}%`;
    const code = tankCode(tank.id);
    const ballast = tank.group === 'Nước dằn';
    const size = ballast ? 10.5 : 8;
    const twoLines = width < 60 && percent !== '' && height > 24;
    const title = `${tank.name}: ${percent ? `đầy ${percent}, ` : ''}dung tích ${formatNumber(tank.capacity, 0)} m³`;
    const middle = top + height / 2 + size * 0.36;
    return (
      <g key={tank.id} role="button" tabIndex={0} aria-label={title} aria-pressed={active} className="cursor-pointer hover:brightness-95"
        onClick={() => onSelect(tank.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(tank.id); } }}>
        <title>{title}</title>
        <g clipPath={`url(#${clip}-${view})`}>
          <rect x={left} y={top} width={width} height={height} fill="#f4fafd" fillOpacity={view === 'profile' && ballast ? 0.72 : 1} />
          {view === 'profile'
            ? <rect x={left} y={top + height * (1 - (fill ?? 0))} width={width} height={height * (fill ?? 0)} fill={COLOR[tank.group]} fillOpacity=".78" />
            : <rect x={left} y={top} width={width} height={height} fill={COLOR[tank.group]} fillOpacity={fill === undefined ? 0.35 : 0.06 + 0.76 * fill} />}
          <rect x={left} y={top} width={width} height={height} fill="none" stroke={active ? '#e11d48' : '#1e3a52'} strokeWidth={active ? 2.6 : 0.9} />
        </g>
        <text x={left + width / 2} textAnchor="middle" fontSize={size} fontWeight="600" fill="#0f2536" stroke="#fff" strokeOpacity=".85" strokeWidth="2.4" paintOrder="stroke" strokeLinejoin="round">
          {twoLines
            ? <><tspan x={left + width / 2} y={middle - size * 0.55}>{code}</tspan><tspan x={left + width / 2} y={middle + size * 0.6}>{percent}</tspan></>
            : <tspan y={middle}>{code}{width >= 60 && percent ? ` ${percent}` : ''}</tspan>}
        </text>
      </g>
    );
  }

  const sternDeck = hull.deckAt(-60);
  const house = (z0: number, z1: number, h0: number, h1: number, fill: string) =>
    <rect x={px(z0)} y={py(sternDeck + h1)} width={(z1 - z0) * SX} height={(h1 - h0) * SY} fill={fill} stroke="#1e3a52" strokeWidth=".9" />;
  const boxes = (zone: 'deck' | 'hold') => cargo.filter((c) => c.zone === zone).map((c) => {
    const length = c.feet === 20 ? 6.06 : 12.19;
    return <rect key={c.id} x={px(cargoZ(c) - length / 2)} y={py(containerCenterHeight(c, hull.deckAt) + CONT_40.h / 2)} width={length * SX} height={CONT_40.h * SY}
      fill={planColor(c, colorBy)} fillOpacity={zone === 'hold' ? 0.75 : 1} stroke="#fff" strokeWidth=".8" />;
  });
  const hullClass = 'fill-slate-200 stroke-[#10293a] dark:fill-slate-700 dark:stroke-slate-300';

  return (
    <div className="overflow-x-auto">
      <div className="mx-auto min-w-[680px] max-w-[1080px] space-y-1 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between text-[11px] font-semibold"><span>← LÁI</span><span>Hình chiếu đứng, nhìn từ mạn phải</span><span>MŨI →</span></div>
        <svg viewBox={`0 0 ${VIEW_W} ${PROFILE_H}`} className="block w-full" aria-label="Hình chiếu đứng các két">
          <defs><clipPath id={`${clip}-profile`}><polygon points={hull.profile} /></clipPath></defs>
          {house(-67, -63, 0, 14.6, '#33475e')}
          {house(-67.1, -62.9, 13, 14, '#e8e6df')}
          {house(-65.5, -54.5, 0, 9, '#f8fafc')}
          {house(-61.5, -54.5, 8.9, 12.3, '#f8fafc')}
          {house(-58.6, -54.4, 10.6, 12, '#16222e')}
          {[2.4, 5.1, 7.8].map((h) => Array.from({ length: 6 }, (_, i) =>
            <rect key={`${h}-${i}`} x={px(-64.4 + i * 1.6)} y={py(sternDeck + h + 0.4)} width="6" height="5" fill="#64748b" />))}
          {boxes('deck')}
          <polygon points={hull.profile} className={hullClass} strokeWidth="1.8" strokeLinejoin="round" />
          {boxes('hold')}
          {tanks.map((tank) => tankShape(tank, 'profile'))}
          <polygon points={hull.profile} fill="none" className="stroke-[#10293a] dark:stroke-slate-300" strokeWidth="1.8" strokeLinejoin="round" pointerEvents="none" />
        </svg>
        <div className="flex justify-between text-[11px] font-semibold"><span className="text-red-600 dark:text-red-400">MẠN TRÁI (PORT)</span><span>Mặt bằng két: màu càng đậm thì két càng đầy</span></div>
        <svg viewBox={`0 0 ${VIEW_W} ${PLAN_H}`} className="block w-full" aria-label="Mặt bằng các két">
          <defs><clipPath id={`${clip}-plan`}><polygon points={hull.plan} /></clipPath></defs>
          <polygon points={hull.plan} className={hullClass} strokeWidth="1.8" strokeLinejoin="round" />
          {tanks.map((tank) => tankShape(tank, 'plan'))}
          <line x1={px(-75)} x2={px(75)} y1={PLAN_CENTER} y2={PLAN_CENTER} stroke="#475569" strokeOpacity=".55" strokeDasharray="7 4" pointerEvents="none" />
          <polygon points={hull.plan} fill="none" className="stroke-[#10293a] dark:stroke-slate-300" strokeWidth="1.8" strokeLinejoin="round" pointerEvents="none" />
        </svg>
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">MẠN PHẢI (STARBOARD)</p>
      </div>
    </div>
  );
}
