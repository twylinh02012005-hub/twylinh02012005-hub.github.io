import { stabilityTrack, stepsAroundLowest, trackSteps, type StabilityTrack, type TrackPoint } from '../../services/liftTimeline';
import type { CargoContainer } from '../../services/stowage';
import type { TankLoading } from '../../services/tanks';
import { afterLift, type LoadSnapshot, type StowageState } from '../stowage/stowageSlice';

/** Số điểm tính trong một lượt, để không làm khựng hình 3D. */
const CHUNK = 12;

type RunState = Pick<StowageState, 'containers' | 'lift' | 'lastRun' | 'density' | 'tankFills' | 'ballastFill'>;

/** Cả lượt cẩu, không phụ thuộc đang xem tới đâu. */
export interface Run {
  total: number;
  order: readonly CargoContainer[];
  /** Tải khi đã làm xong `n` container. */
  at: (n: number) => LoadSnapshot;
}

/** Lượt cẩu đang chạy hoặc vừa xong. Một container thì không có gì để tua nên trả null. */
export function runOf(state: StowageState): Run | null {
  const { containers, lift, lastRun, density }: RunState = state;
  const now: TankLoading = state.tankFills ?? state.ballastFill;
  const run = lift ? { order: [...lift.done, ...lift.queue], kind: lift.kind, done: lift.done.length } : lastRun && { ...lastRun, done: lastRun.order.length };
  if (!run || run.order.length < 2) return null;
  const { order, kind, done } = run;
  const total = order.length;
  const during = lastRun?.tanks ? lastRun.tanks.tankFills ?? lastRun.tanks.ballastFill : now;
  const end = lift ? afterLift(state).tanks : now;
  const inRun = new Set(order.map((c) => c.id));
  // Hàng không thuộc lượt này; khi dỡ thì phần chưa dỡ đang nằm lẫn trong hàng trên tàu.
  const rest = done || kind === 'discharge' ? containers.filter((c) => !inRun.has(c.id)) : containers;
  return {
    total, order,
    at: (n) => ({ containers: [...rest, ...(kind === 'load' ? order.slice(0, n) : order.slice(n))], tanks: n === total ? end : during, density }),
  };
}

/** Hai lượt giống hệt nhau thì đường GM cũng giống, không phải tính lại. */
export const runSignature = ({ total, order, at }: Run): string =>
  JSON.stringify([order.map((c) => c.id), at(0).tanks, at(total).tanks, at(0).density, at(0).containers.length]);

/** Tính GM dọc theo lượt cẩu, mỗi lần một ít. Trả về hàm hủy. */
export function traceRun(run: Run, gmOf: (load: LoadSnapshot) => number | null, done: (track: StabilityTrack | null) => void): () => void {
  let steps = trackSteps(run.total);
  let refined = false;
  const points: TrackPoint[] = [];
  let timer: ReturnType<typeof setTimeout>;
  function next(): void {
    for (const at of steps.splice(0, CHUNK)) {
      const gm = gmOf(run.at(at));
      if (gm !== null && Number.isFinite(gm)) points.push({ at, gm });
    }
    if (!steps.length && !refined && points.length > 1) {
      refined = true;
      points.sort((a, b) => a.at - b.at);
      steps = stepsAroundLowest(points);
    }
    if (steps.length) timer = setTimeout(next, 0);
    else done(points.length > 1 ? stabilityTrack(points) : null);
  }
  timer = setTimeout(next, 0);
  return () => clearTimeout(timer);
}
