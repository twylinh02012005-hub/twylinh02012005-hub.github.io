import { minorTicks, type ChartFrame } from '../../services/chartScale';
import { SvgMath } from '../math/SvgMath';

export interface Tick { value: number; label: string }

const MINOR = 'text-slate-200 dark:text-slate-800';
const MAJOR = 'text-slate-400/80 dark:text-slate-600';
const AXIS = 'text-slate-500 dark:text-slate-400';

/** Lưới kẻ ô như giấy đồ thị, khung viền và số trên hai trục, dùng chung cho mọi đồ thị. Vạch 0 của trục đứng đậm hơn. */
export function ChartGrid({ frame: { x, y, width, height, pad, xRange, yRange }, xTicks, yTicks, font }: {
  frame: ChartFrame; xTicks: readonly Tick[]; yTicks: readonly Tick[]; font: number;
}) {
  const [left, right, top, bottom] = [pad.left, width - pad.right, pad.top, height - pad.bottom];
  const columns = (values: readonly number[]) => values.map((v) => `M${x(v).toFixed(1)} ${top}V${bottom}`).join('');
  const rows = (values: readonly number[]) => values.map((v) => `M${left} ${y(v).toFixed(1)}H${right}`).join('');
  const [xs, ys] = [xTicks.map((t) => t.value), yTicks.map((t) => t.value)];
  return (
    <g fill="none" stroke="currentColor">
      <rect x={left} y={top} width={right - left} height={bottom - top} stroke="none" className="fill-white dark:fill-slate-950" />
      <path d={columns(minorTicks(xs, xRange, x)) + rows(minorTicks(ys, yRange, y))} strokeWidth="0.9" className={MINOR} />
      <path d={columns(xs) + rows(ys)} strokeWidth="1" className={MAJOR} />
      {yRange.from < 0 && yRange.to > 0 && <path d={rows([0])} strokeWidth="1.4" className={AXIS} />}
      <rect x={left} y={top} width={right - left} height={bottom - top} strokeWidth="1.2" className={AXIS} />
      <g stroke="none" fill="currentColor" className="text-slate-700 dark:text-slate-200">
        {xTicks.map(({ value, label }) => <SvgMath key={value} x={x(value)} y={bottom + font + 4} anchor="middle" fontSize={font}>{label}</SvgMath>)}
        {yTicks.map(({ value, label }) => <SvgMath key={value} x={left - 6} y={y(value) + font * 0.35} anchor="end" fontSize={font}>{label}</SvgMath>)}
      </g>
    </g>
  );
}
