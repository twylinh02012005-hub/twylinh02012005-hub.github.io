import { MathText } from '../math/MathText';
import { Num } from '../math/Num';
import type { ChartArea, ChartLine } from './gzGeometry';

/** Mẫu nét của một đường. */
export function LineSwatch({ color, dash }: { color: string; dash?: string }) {
  return <svg width="18" height="6" aria-hidden className="shrink-0"><path d="M0 3H18" stroke={color} strokeWidth="2" strokeDasharray={dash} /></svg>;
}

/** Chú giải; rê chuột trên đồ thị thì hiện thêm trị số tại góc `hover`. */
export function GzLegend({ lines, areas, hover }: { lines: readonly ChartLine[]; areas: readonly ChartArea[]; hover: number | null }) {
  const shown = (line: ChartLine) => hover !== null && hover >= (line.from ?? -Infinity) && hover <= (line.to ?? Infinity);
  return (
    <div className="flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-[13.2px] text-slate-600 dark:text-slate-300">
      {lines.map((line) => (
        <span key={line.label} className="inline-flex items-center gap-1.5">
          <LineSwatch color={line.color} dash={line.dashed ? '5 3' : undefined} />
          <MathText>{line.label}</MathText>
          {shown(line) && <b className="tabular-nums">= <Num value={line.fn(hover!)} digits={3} fixed /></b>}
        </span>
      ))}
      {areas.map((area) => (
        <span key={area.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-sm" style={{ backgroundColor: area.color, opacity: 0.45 }} />
          <MathText>{area.label}</MathText>
        </span>
      ))}
      {hover !== null && <span className="ml-auto tabular-nums"><MathText>φ =</MathText> <Num value={hover} digits={1} unit="°" fixed /></span>}
    </div>
  );
}
