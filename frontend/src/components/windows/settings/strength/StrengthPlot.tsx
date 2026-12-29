import type { ReactNode } from 'react';
import { useChartSize } from '../../../../hooks/useChartSize';
import { useSteadyAxis } from '../../../../hooks/useSteadyAxis';
import { chartFrame, linePath } from '../../../../services/chartScale';
import { LPP } from '../../../../services/stowage';
import { formatNumber } from '../../../../utils/math';
import { ChartGrid } from '../../../charts/ChartGrid';
import { LineSwatch } from '../../../charts/GzLegend';
import { MathText } from '../../../math/MathText';
import { Steady } from '../../../ui/Steady';

/** Khoảng cách vạch dọc (m). */
const X_STEP = 20;
const STATIONS = Array.from({ length: LPP / X_STEP + 1 }, (_, i) => i * X_STEP);

export interface Series {
  label: string;
  color: string;
  x: number[];
  y: number[];
  dash?: string;
}

/** Một dòng số liệu: tên bên trái, trị số bên phải. */
export function Fact({ label, children, title }: { label: string; children: ReactNode; title?: string }) {
  return <p title={title} className="flex flex-wrap justify-between gap-x-2 tabular-nums"><span>{label}</span><span>{children}</span></p>;
}

/** Một khung: số liệu ở trên, đồ thị theo chiều dài tàu (từ lái sang mũi, trục đứng riêng) ở dưới. */
export function StrengthPlot({ title, unit, series, span, wide, signs, children }: {
  title: string; unit: string; series: Series[]; span: number[]; wide?: boolean;
  /** Ý nghĩa phía dương và phía âm của trục đứng, ghi ở góc đồ thị. */
  signs?: [string, string];
  children?: ReactNode;
}) {
  const { ref, width, height, font } = useChartSize(wide ? 0.275 : 0.6, wide ? 165 : 180);
  const values = series.flatMap((s) => s.y).concat(0);
  const yAxis = useSteadyAxis(Math.min(...values), Math.max(...values));
  const pad = { left: font * 4.6, right: 14, top: 8, bottom: font + 10 };
  // Trục ngang chung cho cả ba đồ thị để AP, FP thẳng hàng.
  const range = { from: Math.min(0, ...span), to: Math.max(LPP, ...span) };
  const frame = chartFrame(width, height, pad, range, yAxis);
  // Khung hẹp thì ghi số cách một vạch cho khỏi chạm nhau.
  const every = frame.x(X_STEP) - frame.x(0) < 34 ? 2 : 1;
  const stationLabel = (x: number, i: number) => (x === 0 ? 'AP' : x === LPP ? 'FP' : i % every || (every === 2 && x + X_STEP === LPP) ? '' : `${x} m`);
  return (
    // Ba hàng (số liệu, chú giải, hình) dùng chung lưới cha nên thẳng hàng giữa các khung.
    <figure className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-white/10">
      <Steady className={`text-[13.2px] leading-snug text-slate-600 dark:text-slate-300 ${wide ? 'flex flex-wrap gap-x-6' : ''}`}>{children}</Steady>
      <figcaption className="flex flex-wrap content-start items-center gap-x-3 text-[12.5px] text-slate-600 dark:text-slate-300">
        <b><MathText>{`${title} (${unit})`}</MathText></b>
        {series.filter((s) => s.label).map((s) => <span key={s.label} className="inline-flex items-center gap-1"><LineSwatch color={s.color} dash={s.dash} />{s.label}</span>)}
      </figcaption>
      <div ref={ref} className="min-w-0">
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label={title}>
          <ChartGrid frame={frame} font={font - 1} xTicks={STATIONS.map((value, i) => ({ value, label: stationLabel(value, i) }))}
            yTicks={yAxis.ticks.map((value) => ({ value, label: formatNumber(value, 0) }))} />
          {signs?.map((text, i) => (
            <text key={text} x={pad.left + 5} y={i ? height - pad.bottom - 5 : pad.top + font} fontSize={font - 1} fill="currentColor" className="text-slate-600 dark:text-slate-300">{text}</text>
          ))}
          {series.map((s, index) => (
            <path key={index} d={linePath(frame, s.y.map((v, i) => [s.x[i], v]))} fill="none" stroke={s.color} strokeWidth="1.8" strokeDasharray={s.dash} />
          ))}
        </svg>
      </div>
    </figure>
  );
}
