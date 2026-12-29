import type { Vector3 } from 'three';
import { nextToMove } from './cranePace';
import { PICKED, TRUCK_GAP, type CraneCargo, type PortScene } from './port';
import { BAY_CENTERS, type CargoContainer } from './stowage';

/** Một lượt cẩu ở nhịp 1 (s): vừa đủ cho xe trước chạy đi và xe sau vào chỗ, nên cẩu gần như không phải chờ. */
const CYCLE_SECONDS = 10;
/** Chừa thêm giữa hai xe đỗ (m). */
const PARKING_SLACK = 0.5;
/** Bước mô phỏng dài nhất (s). Chạy nhanh thì chia nhỏ khung hình, để cẩu và xe vẫn đi qua đủ các chặng. */
const STEP = 0.15;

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

/** Lượt cẩu đang chạy. `next` là container của lượt sau, xe đã chở sẵn tới chờ. */
interface CraneCycle {
  item: CargoContainer | null;
  next: CargoContainer | null;
  progress: number;
}

/**
 * Hai cẩu bờ chia nhau hàng đợi và làm theo cặp: cùng bắt đầu, cùng gắp, cùng thả rồi mới sang container kế tiếp.
 * Nhờ vậy hai xe dưới cẩu tới và đi cùng lúc, không xe nào đỗ lại chắn xe của cẩu kia.
 */
export class CraneCrew {
  private epoch: number | undefined;
  private readonly cycles: CraneCycle[] = [0, 1].map(() => ({ item: null, next: null, progress: 0 }));

  constructor(private readonly port: Pick<PortScene, 'drive' | 'advanceTraffic'>) {}

  /** Container cẩu đã nhấc khỏi chỗ cũ mà chưa đặt xuống. */
  get lifted(): CargoContainer[] {
    return this.cycles.flatMap(({ item, progress }) => (item && progress >= PICKED ? [item] : []));
  }

  /** Cho cẩu và xe chạy tiếp. Trả về các container vừa làm xong theo thứ tự, và cẩu có còn chuyển động không. */
  advance(craneSeconds: number, trafficSeconds: number, work: CraneWork | null): { landed: CargoContainer[]; moving: boolean } {
    const landed: CargoContainer[] = [];
    let moving = false;
    if (work && work.epoch !== this.epoch) {
      this.epoch = work.epoch;
      this.cycles.forEach((_cycle, i) => this.release(i));
    }
    const steps = Math.max(1, Math.ceil(Math.max(craneSeconds, trafficSeconds) / STEP));
    for (let i = 0; i < steps; i += 1) {
      if (trafficSeconds) this.port.advanceTraffic(trafficSeconds / steps);
      // Hàng đợi trong store chỉ đổi ở cuối khung hình, nên phải tự bỏ những container vừa xong.
      const queue = work ? work.queue.filter((c) => !landed.includes(c)) : [];
      moving = this.step(craneSeconds / steps, work, queue, landed) || moving;
    }
    return { landed, moving };
  }

  private step(seconds: number, work: CraneWork | null, queue: CargoContainer[], landed: CargoContainer[]): boolean {
    this.dropCancelled(queue);
    if (work?.running && queue.length) this.assign(queue, work.kind);
    let moving = false;
    // Cẩu đang chạy dọc ray hoặc chờ xe thì cẩu kia cũng chờ, không ai vượt trước.
    const pace = Math.min(...this.cycles.map(({ item, progress }) => (item ? progress : 1)));
    const parked = this.parking(work, this.cycles.map(({ item }) => item));
    const parkedNext = this.parking(work, this.cycles.map(({ next }) => next));
    // Làn xe một chiều: cẩu 1 đứng xa hơn nên phải nhận xe đi đầu.
    for (const i of [1, 0]) {
      const cycle = this.cycles[i];
      const { item } = cycle;
      if (!item || !work) {
        // Cẩu rảnh tự chạy về vị trí chờ.
        moving = !!this.port.drive(i, seconds, null, 0) || moving;
        continue;
      }
      moving = true;
      const dt = work.running ? seconds : 0;
      cycle.next ??= this.pick(queue, work.kind, item.bay, item.zone, item) ?? null;
      cycle.progress = this.port.drive(i, dt, work.place(item), Math.min(1, Math.max(cycle.progress, pace + dt / CYCLE_SECONDS)),
        work.look(item), work.kind, cycle.next ? work.look(cycle.next) : undefined, { now: parked[i]!, next: parkedNext[i] ?? parked[i]! });
      if (cycle.progress < 1) continue;
      landed.push(item);
      cycle.item = null;
      cycle.progress = 0;
    }
    return moving;
  }

  /** Chỗ xe đỗ cho hai cẩu: ngay dưới cẩu, trừ khi hai cẩu làm gần nhau thì tách ra vừa đủ cho hai xe nối đuôi. */
  private parking(work: CraneWork | null, items: (CargoContainer | null)[]): (number | undefined)[] {
    const [near, far] = items.map((item) => (item && work ? work.place(item).z : undefined));
    if (near === undefined || far === undefined) return [near, far];
    const shift = Math.max(0, TRUCK_GAP + PARKING_SLACK - (far - near)) / 2;
    return [near - shift, far + shift];
  }

  /** Hoàn tác, xếp xong ngay hoặc đổi phương án: cẩu buông container không còn trong hàng đợi. */
  private dropCancelled(queue: CargoContainer[]): void {
    for (const [i, cycle] of this.cycles.entries()) {
      if (cycle.next && !queue.includes(cycle.next)) cycle.next = null;
      if (cycle.item && !queue.includes(cycle.item)) this.release(i);
    }
  }

  private release(i: number): void {
    const cycle = this.cycles[i];
    if (cycle.item) this.port.drive(i, 0, null, 0);
    cycle.item = null;
    cycle.next = null;
    cycle.progress = 0;
  }

  private pick(queue: CargoContainer[], kind: CraneWork['kind'], bay: number, zone: CargoContainer['zone'], finishing?: CargoContainer) {
    return nextToMove(queue, { bay, zone, kind, finishing, held: this.cycles.flatMap(({ item, next }) => [item, next]) });
  }

  /**
   * Chia việc khi cả hai cẩu đã rảnh. Hai cẩu chung đường ray nên luôn giữ thứ tự bay, và làm xong vùng đang làm
   * (hầm hoặc boong) mới sang vùng kia. Bay đang làm dở được làm tiếp trước.
   */
  private assign(queue: CargoContainer[], kind: CraneWork['kind']): void {
    if (this.cycles.some(({ item }) => item)) return;
    const [left, right] = this.cycles;
    const { zone } = queue[0];
    const open = queue.filter((c) => c.zone === zone).map((c) => c.bay);
    const working = this.cycles.flatMap(({ next }) => (next?.zone === zone ? [next.bay] : []));
    const [first, second] = new Set([...working, ...open]);
    const start = (cycle: CraneCycle, bay: number) => {
      const ready = this.cycles.map(({ next }) => next).find((next) => next?.zone === zone && next.bay === bay);
      cycle.item = ready ?? this.pick(queue, kind, bay, zone) ?? null;
      cycle.progress = 0;
    };
    if (second !== undefined) {
      start(left, Math.min(first, second));
      start(right, Math.max(first, second));
    } else start(first < BAY_CENTERS.length / 2 ? left : right, first);
    for (const cycle of this.cycles) cycle.next = null;
  }
}
