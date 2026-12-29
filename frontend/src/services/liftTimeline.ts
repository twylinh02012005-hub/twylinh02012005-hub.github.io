import { GM_MIN } from './loadingStability';
import type { CargoContainer } from './stowage';
import { bayTurn } from './workPlan';

/** Một điểm trên thanh xem lại: đã làm xong `at` container thì GM bằng chừng này (m). */
export interface TrackPoint { at: number; gm: number }
/** GM dọc theo cả lượt cẩu, và lúc GM thấp nhất. */
export interface StabilityTrack { points: TrackPoint[]; lowest: TrackPoint }

/** Các vị trí cần tính: đều nhau, luôn có đầu và cuối, không quá `limit` điểm. */
export function trackSteps(total: number, limit = 120): number[] {
  const n = Math.min(total, Math.max(limit - 1, 1));
  return Array.from({ length: n + 1 }, (_, i) => Math.round((i * total) / n));
}

/** Các vị trí chưa tính nằm sát điểm thấp nhất: đáy thật có thể rơi vào giữa hai điểm đã tính. */
export function stepsAroundLowest(points: readonly TrackPoint[]): number[] {
  const i = lowestIndex(points);
  const from = points[Math.max(i - 1, 0)].at;
  const to = points[Math.min(i + 1, points.length - 1)].at;
  const known = new Set(points.map((p) => p.at));
  return Array.from({ length: to - from + 1 }, (_, k) => from + k).filter((at) => !known.has(at));
}

const lowestIndex = (points: readonly TrackPoint[]) => points.reduce((best, p, i) => (p.gm < points[best].gm ? i : best), 0);

export function stabilityTrack(points: readonly TrackPoint[]): StabilityTrack {
  const sorted = [...points].sort((a, b) => a.at - b.at);
  return { points: sorted, lowest: sorted[lowestIndex(sorted)] };
}

export type GmTone = 'good' | 'low' | 'unstable';
export const gmTone = (gm: number): GmTone => (gm <= 0 ? 'unstable' : gm < GM_MIN ? 'low' : 'good');

export interface ToneSpan { tone: GmTone; from: number; to: number }
/** Gộp các điểm cùng mức thành đoạn, tính theo tỷ lệ 0–1; chỗ chuyển mức nằm giữa hai điểm. */
export function toneSpans({ points }: StabilityTrack): ToneSpan[] {
  const total = points[points.length - 1].at || 1;
  const spans: ToneSpan[] = [];
  points.forEach(({ at, gm }, i) => {
    const tone = gmTone(gm);
    const last = spans[spans.length - 1];
    if (last?.tone === tone) { last.to = at / total; return; }
    const edge = i ? (points[i - 1].at + at) / 2 / total : 0;
    if (last) last.to = edge;
    spans.push({ tone, from: edge, to: at / total });
  });
  return spans;
}

/** Chỗ cẩu bắt đầu một lượt bay mới, hoặc chuyển giữa hầm và boong. Hai cẩu làm xen kẽ nên lấy lần đầu gặp. */
export function runMarks(order: readonly CargoContainer[]): number[] {
  const seen = new Set<string>();
  return order.flatMap(({ zone, bay }, i) => {
    const key = `${zone}:${bayTurn(bay)}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return i ? [i] : [];
  });
}
