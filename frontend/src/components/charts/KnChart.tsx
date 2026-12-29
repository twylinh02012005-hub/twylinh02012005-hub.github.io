import { useMemo } from 'react';
import { useChartSize } from '../../hooks/useChartSize';
import { angleTicks, chartFrame, linePath, niceAxis } from '../../services/chartScale';
import { formatFixed } from '../../utils/math';
import { SvgMath } from '../math/SvgMath';
import { ChartGrid } from './ChartGrid';
import { LineSwatch } from './GzLegend';

export interface KnPoint { angle: number; kn: number; gz: number }
const COLOR = { kn: '#0891b2', gz: '#059669' };
const RANGE = { from: 0, to: 80 };

/** Đường cong KN và GZ của trạng thái tải, đánh dấu chỗ GZ lớn nhất. */
export function KnChart({ points, peak }: { points: readonly KnPoint[]; peak: { angle: number; gz: number } }) {
  const { ref, width, height, font } = useChartSize(0.46, 210);
  const { frame, yAxis, angles } = useMemo(() => {
    const values = points.flatMap((p) => [p.kn, p.gz]);
    const axis = niceAxis(Math.min(0, ...values), Math.max(2, ...values) * 1.05);
    const pad = { left: font * 3, right: 14, top: 12, bottom: font + 12 };
    return { frame: chartFrame(width, height, pad, RANGE, axis), yAxis: axis, angles: angleTicks(RANGE, width - pad.left - pad.right) };
  }, [points, width, height, font]);
  // Chữ nằm dưới đỉnh, chỗ trống giữa hai đường; đỉnh sát mép thì dạt vào trong.
  const anchor = peak.angle < 20 ? 'start' : peak.angle > 60 ? 'end' : 'middle';

  return (
    <div ref={ref} className="min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Đường cong KN và GZ">
        <ChartGrid frame={frame} font={font} xTicks={angles.map((value) => ({ value, label: `${value}°` }))}
          yTicks={yAxis.ticks.map((value) => ({ value, label: formatFixed(value, yAxis.step < 1 ? 1 : 0) }))} />
        <path d={linePath(frame, points.map((p) => [p.angle, p.kn]))} fill="none" stroke={COLOR.kn} strokeWidth="2" strokeLinejoin="round" />
        <path d={linePath(frame, points.map((p) => [p.angle, p.gz]))} fill="none" stroke={COLOR.gz} strokeWidth="2" strokeLinejoin="round" />
        <circle cx={frame.x(peak.angle)} cy={frame.y(peak.gz)} r="4" fill={COLOR.gz} stroke="white" strokeWidth="2" />
        <SvgMath x={frame.x(peak.angle)} y={frame.y(peak.gz) + font + 8} anchor={anchor} fontSize={font} className="text-slate-600 dark:text-slate-300">
          {`GZmax ${formatFixed(peak.gz, 2)} m ở ${formatFixed(peak.angle, 1)}°`}
        </SvgMath>
      </svg>
      <p className="flex justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5"><LineSwatch color={COLOR.kn} />KN (m)</span>
        <span className="inline-flex items-center gap-1.5"><LineSwatch color={COLOR.gz} />GZ (m)</span>
      </p>
    </div>
  );
}
