import { angleTicks, chartFrame, linePath, niceAxis, type Axis, type ChartFrame, type Range } from '../../services/chartScale';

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

export interface GzScale { frame: ChartFrame; range: Range; yAxis: Axis; angles: number[] }

/** Phần trục góc mà đường được vẽ. */
export const lineRange = (line: ChartLine, range: Range): Range => ({ from: Math.max(line.from ?? range.from, range.from), to: Math.min(line.to ?? range.to, range.to) });

/** Khoảng trị số của mọi đường, chừa một khoảng trống phía trên cho nhãn. */
export function gzExtent(lines: readonly ChartLine[], range: Range): Range {
  let lo = 0;
  let hi = 0.5;
  for (const line of lines) {
    const { from, to } = lineRange(line, range);
    for (let a = from; a <= to; a += 1) {
      const v = line.fn(a);
      if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    }
  }
  return { from: lo, to: hi * 1.08 };
}

/** `yAxis` trống: trục đứng vừa khít mọi đường. */
export function gzScale(lines: readonly ChartLine[], range: Range, width: number, height: number, font: number, yAxis?: Axis): GzScale {
  if (!yAxis) {
    const { from, to } = gzExtent(lines, range);
    yAxis = niceAxis(from, to);
  }
  const pad = { left: font * 3.6, right: 14, top: font + 12, bottom: font * 2 + 12 };
  return { frame: chartFrame(width, height, pad, range, yAxis), range, yAxis, angles: angleTicks(range, width - pad.left - pad.right) };
}

/** Các điểm cách nhau nửa độ. */
function sample({ from, to }: Range, fn: (a: number) => number): [number, number][] {
  const n = Math.max(2, Math.ceil((to - from) / 0.5));
  return Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [a, fn(a)]; });
}

export function gzLinePath(line: ChartLine, { frame, range, yAxis }: GzScale): string {
  return linePath(frame, sample(lineRange(line, range), (a) => { const v = line.fn(a); return Number.isFinite(v) ? Math.min(Math.max(v, yAxis.from), yAxis.to) : v; }));
}

export function gzAreaPath(area: ChartArea, { frame }: GzScale): string {
  const edge = [...sample(area, area.upper), ...sample(area, area.lower).reverse()];
  return `${linePath(frame, edge)}Z`;
}
