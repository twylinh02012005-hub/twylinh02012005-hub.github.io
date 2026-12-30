import type { Vector3 } from 'three';
import { movable } from './cranePace';
import { CRANE_GAP, PICKED, TRUCK_GAP, type CraneCargo, type PortScene } from './port';
import { BAY_CENTERS, cargoZ, type CargoContainer } from './stowage';

/** Một lượt cẩu ở nhịp 1 (s): vừa đủ cho xe trước chạy đi và xe sau vào chỗ, nên cẩu gần như không phải chờ. */
const CYCLE_SECONDS = 10;
/** Chừa thêm giữa hai xe đỗ (m). */
const PARKING_SLACK = 0.5;
/** Bước mô phỏng dài nhất (s). Chạy nhanh thì chia nhỏ khung hình, để cẩu và xe vẫn đi qua đủ các chặng. */
const STEP = 0.15;
/** Tính trước chừng này lượt: đủ cho mọi xe chở hàng đang trên đường từ kho tới cẩu. */
const LOOKAHEAD = 8;

/** Việc của hai cẩu trong khung hình này. */
export interface CraneWork {
  queue: readonly CargoContainer[];
  kind: 'load' | 'discharge';
  running: boolean;
  /** Vị trí ô trên tàu, theo hệ tọa độ của cảnh. */
  place: (item: CargoContainer) => Vector3;
  look: (item: CargoContainer) => CraneCargo;
  /** Đổi sau mỗi lần tua: việc đang làm dở không còn đúng nữa. */
  epoch?: number;
}

/** Container của cẩu phía lái và cẩu phía mũi trong cùng một lượt; null: lượt này cẩu đó không có việc. */
type Pair = [CargoContainer | null, CargoContainer | null];

/**
 * Hai container làm cùng lúc tiếp theo. Hai cẩu chung đường ray nên luôn giữ thứ tự bay, và làm xong vùng đang làm
 * (hầm hoặc boong) mới sang vùng kia. Bay đang làm dở (`working`) được làm tiếp trước.
 */
export function nextPair(queue: readonly CargoContainer[], kind: CraneWork['kind'], working: readonly number[] = []): Pair {
  if (!queue.length) return [null, null];
  const { zone } = queue[0];
  const counts = new Map<number, number>();
  for (const c of queue) if (c.zone === zone) counts.set(c.bay, (counts.get(c.bay) ?? 0) + 1);
  let bays = [...new Set([...working.filter((bay) => counts.has(bay)), ...counts.keys()])].slice(0, 2);
  // Một bay còn nhiều bằng tất cả các bay khác cộng lại thì phải làm ngay, để về cuối không còn một cẩu làm một mình.
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const heavy = [...counts.keys()].find((bay) => counts.get(bay)! * 2 >= total);
  if (heavy !== undefined && bays.length === 2 && !bays.includes(heavy)) {
    // Cẩu gần bay đó hơn thì sang.
    bays = [heavy, Math.abs(bays[0] - heavy) < Math.abs(bays[1] - heavy) ? bays[1] : bays[0]];
  }
  const [near, far] = bays.sort((a, b) => a - b).map((bay) => movable(queue, bay, zone, kind));
  if (!far) return bays[0] < BAY_CENTERS.length / 2 ? [near[0], null] : [null, near[0]];
  // Hai nửa bay 20 ft kề nhau gần hơn bề rộng cẩu: chọn cặp khác, không có thì làm lần lượt.
  for (const left of near) {
    const right = far.find((c) => cargoZ(c) - cargoZ(left) >= CRANE_GAP);
    if (right) return [left, right];
  }
  return [near[0], null];
}

/** Các lượt sắp tới; mỗi lượt coi như các lượt trước đã làm xong. */
function planPairs(queue: readonly CargoContainer[], kind: CraneWork['kind'], working: readonly number[], count: number): Pair[] {
  const pairs: Pair[] = [];
  let left = queue;
  let bays = working;
  while (left.length && pairs.length < count) {
    const pair = nextPair(left, kind, bays);
    pairs.push(pair);
    left = left.filter((c) => !pair.includes(c));
    bays = pair.flatMap((c) => (c ? [c.bay] : []));
  }
  return pairs;
}

/**
 * Hai cẩu bờ chia nhau hàng đợi và làm theo cặp: cùng bắt đầu, cùng gắp, cùng thả rồi mới sang container kế tiếp.
 * Nhờ vậy hai xe dưới cẩu tới và đi cùng lúc, không xe nào đỗ lại chắn xe của cẩu kia.
 */
export class CraneCrew {
  private epoch: number | undefined;
  /** Hàng đợi lúc tính `coming`; người dùng thêm hoặc bớt hàng thì phải tính lại. */
  private planned = 0;
  private coming: Pair[] = [];
  private bays: number[] = [];
  private items: Pair = [null, null];
  private progress = [0, 0];

  constructor(private readonly port: Pick<PortScene, 'drive' | 'advanceTraffic' | 'expectCargo'>) {}

  /** Container cẩu đã nhấc khỏi chỗ cũ mà chưa đặt xuống. */
  get lifted(): CargoContainer[] {
    return this.items.flatMap((item, i) => (item && this.progress[i] >= PICKED ? [item] : []));
  }

  /** Cho cẩu và xe chạy tiếp. Trả về các container vừa làm xong theo thứ tự, và cẩu có còn chuyển động không. */
  advance(craneSeconds: number, trafficSeconds: number, work: CraneWork | null): { landed: CargoContainer[]; moving: boolean } {
    const landed: CargoContainer[] = [];
    let moving = false;
    if (work?.epoch !== this.epoch) {
      this.epoch = work?.epoch;
      this.items.forEach((_item, i) => this.release(i));
      this.bays = [];
      this.coming = [];
    }
    const steps = Math.max(1, Math.ceil(Math.max(craneSeconds, trafficSeconds) / STEP));
    // Hàng đợi trong store chỉ đổi ở cuối khung hình, nên phải tự bỏ những container vừa xong.
    let queue = work ? work.queue : [];
    for (let i = 0; i < steps; i += 1) {
      if (trafficSeconds) this.port.advanceTraffic(trafficSeconds / steps);
      const before = landed.length;
      moving = this.step(craneSeconds / steps, work, queue, landed) || moving;
      if (landed.length > before) queue = queue.filter((c) => !landed.includes(c));
    }
    return { landed, moving };
  }

  private step(seconds: number, work: CraneWork | null, queue: readonly CargoContainer[], landed: CargoContainer[]): boolean {
    this.items.forEach((item, i) => { if (item && !queue.includes(item)) this.release(i); });
    if (work?.running) this.plan(queue, work);
    let moving = false;
    // Cẩu đang chạy dọc ray hoặc chờ xe thì cẩu kia cũng chờ, không ai vượt trước.
    const pace = Math.min(...this.items.map((item, i) => (item ? this.progress[i] : 1)));
    const next: Pair = this.coming[0] ?? [null, null];
    const parked = this.parking(work, this.items);
    const parkedNext = this.parking(work, next);
    // Làn xe một chiều: cẩu 1 đứng xa hơn nên phải nhận xe đi đầu.
    for (const i of [1, 0]) {
      const item = this.items[i];
      if (!item || !work) {
        // Cẩu rảnh tự chạy về vị trí chờ.
        moving = !!this.port.drive(i, seconds, null, 0) || moving;
        continue;
      }
      moving = true;
      const dt = work.running ? seconds : 0;
      const later = next[i];
      this.progress[i] = this.port.drive(i, dt, work.place(item), Math.min(1, Math.max(this.progress[i], pace + dt / CYCLE_SECONDS)),
        work.look(item), work.kind, later ? work.look(later) : undefined, { now: parked[i]!, next: parkedNext[i] ?? parked[i]! });
      if (this.progress[i] < 1) continue;
      landed.push(item);
      this.items[i] = null;
      this.progress[i] = 0;
    }
    return moving;
  }

  /** Chỗ xe đỗ cho hai cẩu: ngay dưới cẩu, trừ khi hai cẩu làm gần nhau thì tách ra vừa đủ cho hai xe nối đuôi. */
  private parking(work: CraneWork | null, items: Pair): (number | undefined)[] {
    const [near, far] = items.map((item) => (item && work ? work.place(item).z : undefined));
    if (near === undefined || far === undefined) return [near, far];
    const shift = Math.max(0, TRUCK_GAP + PARKING_SLACK - (far - near)) / 2;
    return [near - shift, far + shift];
  }

  /** Cẩu buông việc đang làm: hoàn tác, xếp xong ngay, đổi phương án hoặc tua. */
  private release(i: number): void {
    if (this.items[i]) this.port.drive(i, 0, null, 0);
    this.items[i] = null;
    this.progress[i] = 0;
  }

  /** Chia việc khi cả hai cẩu đã rảnh, và tính trước các lượt sau cho xe chở đúng hàng tới. */
  private plan(queue: readonly CargoContainer[], work: CraneWork): void {
    const busy = this.items.some(Boolean);
    const waiting = queue.length - this.items.filter(Boolean).length;
    const stale = this.planned !== waiting || (this.coming[0] ?? []).some((c) => c && !queue.includes(c));
    if (busy && !stale) return;
    if (!busy) {
      const [pair] = planPairs(queue, work.kind, this.bays, 1);
      if (!pair) return;
      this.items = [...pair];
      this.progress = [0, 0];
      this.bays = pair.flatMap((c) => (c ? [c.bay] : []));
    }
    const rest = queue.filter((c) => !this.items.includes(c));
    this.planned = rest.length;
    this.coming = planPairs(rest, work.kind, this.bays, LOOKAHEAD);
    const looks = [0, 1].map((i) => this.coming.flatMap((pair) => (pair[i] ? [work.look(pair[i])] : [])));
    if (work.kind === 'load') this.port.expectCargo([looks[0], looks[1]]);
  }
}
