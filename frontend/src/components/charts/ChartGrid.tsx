import type { ChartFrame } from '../../services/chartScale';
import { SvgMath } from '../math/SvgMath';

export interface Tick { value: number; label: string }

/** Lưới và số trên hai trục, dùng chung cho mọi đồ thị. Vạch 0 của trục đứng đậm hơn. */
export function ChartGrid({ frame: { x, y, width, height, pad }, xTicks, yTicks, font }: {
  frame: ChartFrame; xTicks: readonly Tick[]; yTicks: readonly Tick[]; font: number;
}) {
  const bottom = height - pad.bottom;
  return (
    <g stroke="currentColor">
      {xTicks.map(({ value }) => (
        <line key={value} x1={x(value)} x2={x(value)} y1={pad.top} y2={bottom} strokeWidth="0.6" className="text-slate-200 dark:text-slate-800" />
      ))}
      {yTicks.map(({ value }) => (
        <line key={value} x1={pad.left} x2={width - pad.right} y1={y(value)} y2={y(value)} strokeWidth={value === 0 ? 1.2 : 0.6}
          className={value === 0 ? 'text-slate-400 dark:text-slate-500' : 'text-slate-200 dark:text-slate-800'} />
      ))}
      <g stroke="none" className="text-slate-500 dark:text-slate-400">
        {xTicks.map(({ value, label }) => <SvgMath key={value} x={x(value)} y={bottom + font + 4} anchor="middle" fontSize={font}>{label}</SvgMath>)}
        {yTicks.map(({ value, label }) => <SvgMath key={value} x={pad.left - 6} y={y(value) + font * 0.35} anchor="end" fontSize={font}>{label}</SvgMath>)}
      </g>
    </g>
  );
}
