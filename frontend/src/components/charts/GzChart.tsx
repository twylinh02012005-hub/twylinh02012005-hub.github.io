import { useMemo, useRef, useState } from 'react';
import { formatNumber } from '../../utils/math';

export interface ChartLine {
  label: string;
  color: string;
  dashed?: boolean;
  fn: (angleDeg: number) => number;
  /** Chỉ vẽ trong khoảng này (mặc định toàn trục). */
  from?: number;
  to?: number;
}

export interface ChartArea {
  label: string;
  color: string;
  from: number;
  to: number;
  upper: (angleDeg: number) => number;
  lower: (angleDeg: number) => number;
}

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
  height?: number;
}

const W = 560;
const PAD = { left: 44, right: 14, top: 14, bottom: 28 };

function niceStep(span: number): number {
  const raw = span / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}

/** Đồ thị đường cong ổn định GZ(φ) với vùng diện tích, đường dóng và chú giải. */
export function GzChart({
  lines,
  areas = [],
  markers = [],
  verticals = [],
  xMin = 0,
  xMax = 80,
  ariaLabel,
  height = 260,
}: GzChartProps) {
  const H = height;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const scale = useMemo(() => {
    let lo = 0;
    let hi = 0.5;
    for (const line of lines) {
      const a0 = Math.max(line.from ?? xMin, xMin);
      const a1 = Math.min(line.to ?? xMax, xMax);
      for (let a = a0; a <= a1; a += 1) {
        const v = line.fn(a);
        if (Number.isFinite(v)) {
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      }
    }
    const step = niceStep(hi - lo);
    const yMin = Math.floor(lo / step) * step;
    const yMax = Math.ceil((hi * 1.08) / step) * step;
    const x = (a: number) => PAD.left + ((a - xMin) / (xMax - xMin)) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
    const ticks: number[] = [];
    for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v / step) * step);
    const xTicks: number[] = [];
    const xStep = xMax - xMin > 60 ? 10 : 5;
    for (let a = Math.ceil(xMin / xStep) * xStep; a <= xMax; a += xStep) xTicks.push(a);
    return { x, y, ticks, xTicks, yMin, yMax, step };
  }, [lines, xMin, xMax, H]);

  const path = (fn: (a: number) => number, from: number, to: number) => {
    const pts: string[] = [];
    const n = Math.max(2, Math.ceil((to - from) / 0.5));
    for (let i = 0; i <= n; i += 1) {
      const a = from + ((to - from) * i) / n;
      const v = fn(a);
      if (!Number.isFinite(v)) continue;
      pts.push(`${scale.x(a).toFixed(1)},${scale.y(Math.max(Math.min(v, scale.yMax), scale.yMin)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const areaPath = (area: ChartArea) => {
    const n = Math.max(2, Math.ceil((area.to - area.from) / 0.5));
    const top: string[] = [];
    const bottom: string[] = [];
    for (let i = 0; i <= n; i += 1) {
      const a = area.from + ((area.to - area.from) * i) / n;
      top.push(`${scale.x(a).toFixed(1)},${scale.y(area.upper(a)).toFixed(1)}`);
      bottom.unshift(`${scale.x(a).toFixed(1)},${scale.y(area.lower(a)).toFixed(1)}`);
    }
    return `M${top.join(' L')} L${bottom.join(' L')} Z`;
  };

  const onMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const a = xMin + ((px - PAD.left) / (W - PAD.left - PAD.right)) * (xMax - xMin);
    setHover(a >= xMin && a <= xMax ? Math.round(a * 2) / 2 : null);
  };

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {scale.ticks.map((v) => (
          <g key={v}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={scale.y(v)}
              y2={scale.y(v)}
              stroke="currentColor"
              strokeWidth={Math.abs(v) < 1e-9 ? 1.2 : 0.5}
              className={Math.abs(v) < 1e-9 ? 'text-slate-400 dark:text-slate-500' : 'text-slate-200 dark:text-slate-800'}
            />
            <text x={PAD.left - 6} y={scale.y(v) + 3} textAnchor="end" fontSize="10" fill="currentColor" className="text-slate-500 dark:text-slate-400">
              {formatNumber(v, scale.step < 0.1 ? 2 : 1)}
            </text>
          </g>
        ))}
        {scale.xTicks.map((a) => (
          <g key={a}>
            <line
              x1={scale.x(a)}
              x2={scale.x(a)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="currentColor"
              strokeWidth="0.5"
              className="text-slate-200 dark:text-slate-800"
            />
            <text x={scale.x(a)} y={H - 10} textAnchor="middle" fontSize="10" fill="currentColor" className="text-slate-500 dark:text-slate-400">
              {a}°
            </text>
          </g>
        ))}
        <text x={W - PAD.right} y={H - 0} textAnchor="end" fontSize="9" fill="currentColor" className="text-slate-400">
          góc nghiêng φ
        </text>
        <text x={4} y={PAD.top - 2} fontSize="9" fill="currentColor" className="text-slate-400">
          m
        </text>

        {areas.map((area) => (
          <path key={area.label} d={areaPath(area)} fill={area.color} fillOpacity={0.22} stroke="none" />
        ))}
        {verticals.map((v) => (
          <g key={v.label}>
            <line
              x1={scale.x(v.angle)}
              x2={scale.x(v.angle)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="currentColor"
              strokeDasharray="2 3"
              strokeWidth="0.8"
              className="text-slate-400 dark:text-slate-500"
            />
            <text x={scale.x(v.angle) + 3} y={PAD.top + 9} fontSize="9" fill="currentColor" className="text-slate-500 dark:text-slate-400">
              {v.label}
            </text>
          </g>
        ))}
        {lines.map((line) => (
          <polyline
            key={line.label}
            points={path(line.fn, Math.max(line.from ?? xMin, xMin), Math.min(line.to ?? xMax, xMax))}
            fill="none"
            stroke={line.color}
            strokeWidth="2"
            strokeDasharray={line.dashed ? '6 4' : undefined}
            strokeLinejoin="round"
          />
        ))}
        {markers.map((m) => (
          <g key={m.label}>
            <circle cx={scale.x(m.angle)} cy={scale.y(m.value)} r="4" fill="currentColor" stroke="white" strokeWidth="2" className="text-slate-700 dark:text-slate-200" />
            <text x={scale.x(m.angle) + 6} y={scale.y(m.value) - 6} fontSize="10" fill="currentColor" className="text-slate-600 dark:text-slate-300">
              {m.label}
            </text>
          </g>
        ))}
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={scale.x(hover)} x2={scale.x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="currentColor" strokeWidth="1" className="text-slate-400" />
            {lines.map((line) => {
              if (hover < (line.from ?? xMin) || hover > (line.to ?? xMax)) return null;
              const v = line.fn(hover);
              if (!Number.isFinite(v)) return null;
              return <circle key={line.label} cx={scale.x(hover)} cy={scale.y(v)} r="4" fill={line.color} stroke="white" strokeWidth="2" />;
            })}
          </g>
        )}
      </svg>

      <div className="flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        {lines.map((line) => (
          <span key={line.label} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" x2="18" y1="3" y2="3" stroke={line.color} strokeWidth="2" strokeDasharray={line.dashed ? '5 3' : undefined} />
            </svg>
            {line.label}
            {hover !== null && hover >= (line.from ?? xMin) && hover <= (line.to ?? xMax) && (
              <b className="font-mono tabular-nums">= {formatNumber(line.fn(hover), 3)}</b>
            )}
          </span>
        ))}
        {areas.map((area) => (
          <span key={area.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm" style={{ backgroundColor: area.color, opacity: 0.45 }} />
            {area.label}
          </span>
        ))}
        {hover !== null && <span className="ml-auto font-mono tabular-nums">φ = {formatNumber(hover, 1)}°</span>}
      </div>
    </div>
  );
}
