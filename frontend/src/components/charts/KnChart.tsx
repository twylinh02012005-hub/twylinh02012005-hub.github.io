import { useMemo } from 'react';
import { useChartSize } from '../../hooks/useChartSize';
import { useSteadyAxis } from '../../hooks/useSteadyAxis';
import { angleTicks, chartFrame, labelBaseline, type ChartFrame } from '../../services/chartScale';
import { curveThrough, type Point } from '../../services/shipOutline';
import { formatFixed } from '../../utils/math';
import { SvgMath } from '../math/SvgMath';
import { ChartGrid } from './ChartGrid';
import { LineSwatch } from './GzLegend';

export interface KnPoint { angle: number; kn: number; gz: number }
const COLOR = { kn: '#0891b2', gz: '#059669' };
const RANGE = { from: 0, to: 80 };

/** Các trị tính cách nhau 5° nên nối bằng đường cong trơn. */
const smooth = ({ x, y }: ChartFrame, points: [number, number][]) => {
  const at = points.filter(([, v]) => Number.isFinite(v)).map(([a, v]): Point => [x(a), y(v)]);
  return at.length ? `M${at[0].join(' ')}${curveThrough(at)}` : '';
};

/** Đường cong KN và GZ của trạng thái tải, đánh dấu chỗ GZ lớn nhất. */
export function KnChart({ points, peak }: { points: readonly KnPoint[]; peak: { angle: number; gz: number } }) {
  const { ref, width, height, font } = useChartSize(0.62, 250);
  const values = points.flatMap((p) => [p.kn, p.gz]);
  const yAxis = useSteadyAxis(Math.min(0, ...values), Math.max(2, ...values) * 1.05);
  const { frame, angles } = useMemo(() => {
    const pad = { left: font * 3, right: 14, top: font + 10, bottom: font * 2 + 14 };
    return { frame: chartFrame(width, height, pad, RANGE, yAxis), angles: angleTicks(RANGE, width - pad.left - pad.right) };
  }, [width, height, font, yAxis]);
  // GZ không dương ở góc nào thì không có đỉnh để đánh dấu.
  const positive = peak.gz > 0.005;
  // Chữ nằm giữa hai đường, tránh trục 0; đỉnh sát mép thì dạt vào trong.
  const anchor = peak.angle < 20 ? 'start' : peak.angle > 60 ? 'end' : 'middle';
  const kn = points.reduce((best, p) => (Math.abs(p.angle - peak.angle) < Math.abs(best.angle - peak.angle) ? p : best), points[0]).kn;
  const plate = 'rounded bg-white/90 px-1 dark:bg-slate-950/90';

  return (
    <div ref={ref} className="min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Đường cong KN và GZ">
        <ChartGrid frame={frame} font={font} xTicks={angles.map((value) => ({ value, label: `${value}°` }))}
          yTicks={yAxis.ticks.map((value) => ({ value, label: formatFixed(value, yAxis.step < 1 ? 1 : 0) }))} />
        <path d={smooth(frame, points.map((p) => [p.angle, p.kn]))} fill="none" stroke={COLOR.kn} strokeWidth="2.4" strokeLinecap="round" />
        <path d={smooth(frame, points.map((p) => [p.angle, p.gz]))} fill="none" stroke={COLOR.gz} strokeWidth="2.4" strokeLinecap="round" />
        <SvgMath x={(frame.pad.left + width - frame.pad.right) / 2} y={height - 4} anchor="middle" fontSize={font} className="text-slate-700 dark:text-slate-200">góc nghiêng φ (°)</SvgMath>
        <SvgMath x={4} y={font} fontSize={font} className="text-slate-700 dark:text-slate-200">KN, GZ (m)</SvgMath>
        {/* Dóng từ đỉnh xuống trục góc để đọc được góc có GZ lớn nhất. */}
        {positive ? (
          <g>
            <path d={`M${frame.x(peak.angle)} ${frame.y(peak.gz)}V${frame.y(0)}`} stroke={COLOR.gz} strokeWidth="1.2" strokeDasharray="4 3" />
            <circle cx={frame.x(peak.angle)} cy={frame.y(peak.gz)} r="4" fill={COLOR.gz} stroke="white" strokeWidth="2" />
            <SvgMath x={frame.x(peak.angle)} y={labelBaseline(frame.y(peak.gz), frame.y(kn) + 4, font)} anchor={anchor} fontSize={font} className="text-slate-800 dark:text-slate-100" bold labelClass={plate}>
              {`GZmax ${formatFixed(peak.gz, 2)} m ở ${formatFixed(peak.angle, 1)}°`}
            </SvgMath>
          </g>
        ) : (
          <SvgMath x={frame.x(40)} y={frame.y(0) - font * 0.8} anchor="middle" fontSize={font} className="text-rose-700 dark:text-rose-400" bold labelClass={plate}>
            GZ không dương ở mọi góc
          </SvgMath>
        )}
      </svg>
      <p className="flex justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5"><LineSwatch color={COLOR.kn} />KN (m)</span>
        <span className="inline-flex items-center gap-1.5"><LineSwatch color={COLOR.gz} />GZ (m)</span>
      </p>
    </div>
  );
}
