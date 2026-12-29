import type { CargoBox } from '../../../../services/arrangementCargo';
import { bayCode } from '../../../../services/autoStow';
import { SvgMath } from '../../../math/SvgMath';
import { DIMENSION_X, span, X } from './layout';

/** Một ô hàng. Nền đặc phía dưới giữ đúng màu cảng khi ô nằm trên màu sơn thân tàu. */
export function CargoRect({ box, y, height, opacity }: { box: CargoBox; y: number; height: number; opacity: number }) {
  const place = { ...span(box), y, height, rx: 1 };
  if (!box.color) return <rect {...place} fill="#fbbf24" fillOpacity=".06" stroke="#d97706" strokeWidth=".9" strokeDasharray="3 2" />;
  return <g data-cargo={box.zone}>
    <rect {...place} className="fill-white dark:fill-slate-900" />
    <rect {...place} fill={box.color} fillOpacity={opacity} stroke="#fff" strokeOpacity=".8" strokeWidth=".9" />
  </g>;
}

/** Mũi tên hai đầu của đường kích thước; đặt trong <defs> với `id` riêng của từng hình. */
export function DimensionArrow({ id }: { id: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 1.5L9 5L0 8.5Z" className="fill-slate-500 dark:fill-slate-400" />
    </marker>
  );
}

const INK_TEXT = 'text-slate-600 dark:text-slate-300';

/** Đường kích thước nằm ngang giữa hai vị trí dọc tàu. */
export function WidthLine({ z: [z0, z1], y, arrow, children }: { z: [number, number]; y: number; arrow: string; children: string }) {
  return (
    <g className="stroke-slate-500 dark:stroke-slate-400">
      <line x1={X(z0) + 1} x2={X(z1) - 1} y1={y} y2={y} markerStart={`url(#${arrow})`} markerEnd={`url(#${arrow})`} />
      {[z0, z1].map((z) => <line key={z} x1={X(z)} x2={X(z)} y1={y - 6} y2={y + 6} />)}
      <g stroke="none"><SvgMath x={X((z0 + z1) / 2)} y={y + 4} anchor="middle" fontSize={12} bold className={INK_TEXT} labelClass="bg-white px-1.5 dark:bg-slate-900">{children}</SvgMath></g>
    </g>
  );
}

/** Đường kích thước thẳng đứng ở mép phải bản vẽ. */
export function HeightLine({ y: [y0, y1], arrow, children }: { y: [number, number]; arrow: string; children: string }) {
  const middle = (y0 + y1) / 2;
  return (
    <g className="stroke-slate-500 dark:stroke-slate-400">
      <line x1={DIMENSION_X} x2={DIMENSION_X} y1={y0 + 1} y2={y1 - 1} markerStart={`url(#${arrow})`} markerEnd={`url(#${arrow})`} />
      {[y0, y1].map((y) => <line key={y} x1={DIMENSION_X - 6} x2={DIMENSION_X + 6} y1={y} y2={y} />)}
      <g stroke="none" transform={`rotate(-90 ${DIMENSION_X + 18} ${middle})`}><SvgMath x={DIMENSION_X + 18} y={middle + 4} anchor="middle" fontSize={12} bold className={INK_TEXT}>{children}</SvgMath></g>
    </g>
  );
}

/** Số bay; bay cẩu đang làm hiện màu cam. */
export function BayLabel({ z, bay, y, working }: { z: number; bay: number; y: number; working: boolean }) {
  return <text x={X(z)} y={y} textAnchor="middle" fontSize="12" fontWeight="600"
    className={working ? 'fill-orange-600 dark:fill-orange-400' : 'fill-slate-600 dark:fill-slate-300'}>{bayCode(bay)}</text>;
}
