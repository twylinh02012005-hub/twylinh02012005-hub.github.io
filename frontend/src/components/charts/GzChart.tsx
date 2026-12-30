import { useMemo, useState, type PointerEvent } from 'react';
import { useChartSize } from '../../hooks/useChartSize';
import { useSteadyAxis } from '../../hooks/useSteadyAxis';
import { labelBaseline } from '../../services/chartScale';
import { formatFixed } from '../../utils/math';
import { SvgMath } from '../math/SvgMath';
import { ChartGrid } from './ChartGrid';
import { gzAreaPath, gzExtent, gzLinePath, gzScale, lineRange, type ChartArea, type ChartLine } from './gzGeometry';
import { GzLegend } from './GzLegend';

export interface ChartMarker {
  angle: number;
  value: number;
  label: string;
}

export interface GzChartProps {
  lines: ChartLine[];
  areas?: ChartArea[];
  markers?: ChartMarker[];
  /** Đường dọc đánh dấu góc (vd 30°, 40°, φf). */
  verticals?: Array<{ angle: number; label: string }>;
  xMin?: number;
  xMax?: number;
  ariaLabel: string;
  /** Cao chia rộng. */
  ratio?: number;
}

/** Đồ thị đường cong ổn định GZ(φ) với vùng diện tích, đường dóng và chú giải. */
export function GzChart({ lines, areas = [], markers = [], verticals = [], xMin = 0, xMax = 80, ariaLabel, ratio = 0.46 }: GzChartProps) {
  const { ref, width, height, font } = useChartSize(ratio);
  const [hover, setHover] = useState<number | null>(null);
  const range = useMemo(() => ({ from: xMin, to: xMax }), [xMin, xMax]);
  const extent = useMemo(() => gzExtent(lines, range), [lines, range]);
  const yAxis = useSteadyAxis(extent.from, extent.to);
  const scale = useMemo(() => gzScale(lines, range, width, height, font, yAxis), [lines, range, width, height, font, yAxis]);
  const { frame } = scale;
  const { x, y, pad } = frame;
  const bottom = height - pad.bottom;

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    const a = xMin + ((px - pad.left) / (width - pad.left - pad.right)) * (xMax - xMin);
    setHover(a >= xMin && a <= xMax ? Math.round(a * 2) / 2 : null);
  };

  return (
    <div ref={ref} className="min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y select-none" role="img" aria-label={ariaLabel}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <ChartGrid frame={frame} font={font}
          xTicks={scale.angles.map((value) => ({ value, label: `${formatFixed(value, 0)}°` }))}
          yTicks={yAxis.ticks.map((value) => ({ value, label: formatFixed(value, yAxis.step < 0.1 ? 2 : 1) }))} />
        <SvgMath x={width - pad.right} y={height - 4} anchor="end" fontSize={font} className="text-slate-700 dark:text-slate-200">góc nghiêng φ (°)</SvgMath>
        <SvgMath x={4} y={font} fontSize={font} className="text-slate-700 dark:text-slate-200">GZ (m)</SvgMath>

        {areas.map((area) => <path key={area.label} d={gzAreaPath(area, scale)} fill={area.color} fillOpacity={0.22} />)}
        {verticals.map((v) => (
          <g key={v.label}>
            <line x1={x(v.angle)} x2={x(v.angle)} y1={pad.top} y2={bottom} stroke="currentColor" strokeDasharray="2 3" strokeWidth="0.8" className="text-slate-400 dark:text-slate-500" />
            <SvgMath x={x(v.angle) + 3} y={pad.top + font} fontSize={font - 1} className="text-slate-600 dark:text-slate-300">{v.label}</SvgMath>
          </g>
        ))}
        {lines.map((line) => (
          <path key={line.label} d={gzLinePath(line, scale)} fill="none" stroke={line.color} strokeWidth="2.4" strokeDasharray={line.dashed ? '6 4' : undefined} strokeLinejoin="round" />
        ))}
        {markers.map((m) => (
          <g key={m.label}>
            <circle cx={x(m.angle)} cy={y(m.value)} r="4" fill="currentColor" stroke="white" strokeWidth="2" className="text-slate-700 dark:text-slate-200" />
            <SvgMath x={x(m.angle)} anchor="middle" y={labelBaseline(y(m.value), pad.top + (verticals.length ? font * 1.4 : 0), font)} fontSize={font} className="text-slate-800 dark:text-slate-100" bold
              labelClass="rounded bg-white/90 px-1 dark:bg-slate-950/90">{m.label}</SvgMath>
          </g>
        ))}
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={bottom} stroke="currentColor" strokeWidth="1" className="text-slate-400" />
            {lines.map((line) => {
              const { from, to } = lineRange(line, range);
              const v = line.fn(hover);
              return hover >= from && hover <= to && Number.isFinite(v)
                ? <circle key={line.label} cx={x(hover)} cy={y(v)} r="4" fill={line.color} stroke="white" strokeWidth="2" /> : null;
            })}
          </g>
        )}
      </svg>
      <GzLegend lines={lines} areas={areas} hover={hover} />
    </div>
  );
}
