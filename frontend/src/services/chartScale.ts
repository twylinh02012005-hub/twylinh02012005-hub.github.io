import { niceStep } from '../utils/math';

export interface Range { from: number; to: number }
export interface Axis extends Range { step: number; ticks: number[] }
export interface Padding { left: number; right: number; top: number; bottom: number }

/** Bỏ sai số cộng dồn của số thực, vd. 0,30000000000000004. */
const snap = (value: number, step: number) => { const n = Math.round(value / step) * step; return Object.is(n, -0) ? 0 : Number(n.toPrecision(12)); };

/** Phần vượt vạch nhỏ hơn chừng này của một bước thì bỏ qua, vd. GZ(0°) = −0,001 m không kéo trục xuống −2. */
const SLACK = 0.02;

/** Trục chia vạch tròn số, luôn có vạch 0 khi khoảng giá trị chứa 0. */
export function niceAxis(from: number, to: number): Axis {
  const span = Math.max(to - from, 1e-6);
  const step = niceStep(span);
  const first = Math.floor(from / step + SLACK);
  const last = Math.max(Math.ceil(to / step - SLACK), first + 1);
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => snap((first + i) * step, step));
  return { from: ticks[0], to: ticks[ticks.length - 1], step, ticks };
}

/** Trục đang dùng được giữ lại khi còn chứa hết dữ liệu và dữ liệu còn chiếm ít nhất nửa trục. */
export function steadyAxis(held: Axis | null, from: number, to: number): Axis {
  const next = niceAxis(from, to);
  const fits = held && held.from <= next.from && held.to >= next.to && next.to - next.from >= (held.to - held.from) / 2;
  return fits ? held : next;
}

/** Vạch của trục góc: bước 5°, 10° hoặc 20°, thưa dần khi hình hẹp để số không chạm nhau. */
export function angleTicks({ from, to }: Range, widthPx: number, minGapPx = 34): number[] {
  const step = [5, 10, 20].find((s) => (s / (to - from)) * widthPx >= minGapPx && (to - from) / s <= 12) ?? 20;
  const ticks: number[] = [];
  for (let a = Math.ceil(from / step) * step; a <= to; a += step) ticks.push(a === 0 ? 0 : a);
  return ticks;
}

/** Khoảng cách nhỏ nhất giữa hai vạch nhỏ (px); sát hơn thì lưới thành mảng xám. */
const MIN_CELL = 7;

/** Các vạch nhỏ chia mỗi ô lớn thành 4 hoặc 5 ô tròn số, như giấy kẻ ô; ô quá hẹp thì chia đôi hoặc thôi. */
export function minorTicks(ticks: readonly number[], { from, to }: Range, toPx: (value: number) => number): number[] {
  if (ticks.length < 2) return [];
  const step = ticks[1] - ticks[0];
  const gap = Math.abs(toPx(ticks[1]) - toPx(ticks[0]));
  const lead = Number(step.toExponential()[0]);
  const parts = [lead === 2 ? 4 : 5, 2].find((n) => gap / n >= MIN_CELL);
  if (!parts) return [];
  const small = step / parts;
  const minor: number[] = [];
  for (let i = Math.ceil((from - ticks[0]) / small - 1e-9); ticks[0] + i * small <= to + small * 1e-6; i += 1) {
    if (i % parts) minor.push(snap(ticks[0] + i * small, small));
  }
  return minor;
}

/** Khung vẽ: đổi giá trị trên hai trục sang px. */
export interface ChartFrame {
  width: number;
  height: number;
  pad: Padding;
  x: (value: number) => number;
  y: (value: number) => number;
  xRange: Range;
  yRange: Range;
}

export function chartFrame(width: number, height: number, pad: Padding, xRange: Range, yRange: Range): ChartFrame {
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  return {
    width, height, pad, xRange, yRange,
    x: (v) => pad.left + ((v - xRange.from) / (xRange.to - xRange.from)) * w,
    y: (v) => pad.top + ((yRange.to - v) / (yRange.to - yRange.from)) * h,
  };
}

/**
 * Đường chân chữ (px) của nhãn đặt ở điểm `at`: phía trên điểm nếu chữ còn nằm trọn dưới `ceiling` (mép khung hoặc
 * đường khác), không thì phía dưới.
 */
export function labelBaseline(at: number, ceiling: number, font: number): number {
  const above = at - font * 0.9;
  return above - font * 1.3 >= ceiling ? above : at + font * 1.9;
}

/** Thuộc tính `d` của đường gấp khúc qua các điểm; điểm không có trị số thì bỏ qua. */
export function linePath({ x, y }: ChartFrame, points: readonly (readonly [number, number])[]): string {
  return points.filter(([, v]) => Number.isFinite(v)).map(([a, v], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${y(v).toFixed(1)}`).join('');
}
