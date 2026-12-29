import type { Vector3 } from 'three';
import { nextToMove } from './cranePace';
import { PICKED, type CraneCargo, type PortScene } from './port';
import { BAY_CENTERS, type CargoContainer } from './stowage';

/** Một lượt cẩu ở nhịp 1 dài chừng này (s), chưa kể lúc chờ xe. */
const CYCLE_SECONDS = 8;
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
  /** Chạy nhanh: hàng lên tàu theo nhóm ở nơi khác, hai cẩu chỉ đứng ở bay đang làm. */
  grouped?: boolean;
  /** Đổi sau mỗi lần tua: việc đang làm dở không còn đúng nữa. */
  epoch?: number;
}

/** Lượt cẩu đang chạy. `next` là container của lượt sau, xe đã chở sẵn tới chờ. */
interface CraneCycle {
  item: CargoContainer | null;
  next: CargoContainer | null;
  progress: number;
}

/** Hai cẩu bờ chia nhau hàng đợi. Mỗi cẩu gắp một container, đặt xong mới gắp container kế tiếp. */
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
      if (work?.grouped) {
        moving = this.hover(craneSeconds / steps, work) || moving;
        continue;
      }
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
    for (const [i, cycle] of this.cycles.entries()) {
      const { item } = cycle;
      if (!item || !work) {
        // Cẩu rảnh tự chạy về vị trí chờ.
        moving = !!this.port.drive(i, seconds, null, 0) || moving;
        continue;
      }
      moving = true;
      const dt = work.running ? seconds : 0;
      cycle.next ??= this.pick(queue, work.kind, item.bay, item.zone, item) ?? null;
      cycle.progress = this.port.drive(i, dt, work.place(item), Math.min(1, cycle.progress + dt / CYCLE_SECONDS),
        work.look(item), work.kind, cycle.next ? work.look(cycle.next) : undefined);
      if (cycle.progress < 1) continue;
      landed.push(item);
      cycle.item = null;
      cycle.progress = 0;
    }
    return moving;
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

  /** Mỗi cẩu tới một bay đang làm rồi đứng đó, không gắp hàng. Hai cẩu giữ thứ tự bay như lúc làm thật. */
  private hover(seconds: number, work: CraneWork): boolean {
    const first = work.queue[0];
    const second = work.queue.find((c) => c.zone === first?.zone && c.bay !== first.bay);
    const targets = [first, second].filter((c) => !!c).sort((a, b) => a.bay - b.bay);
    const wanted = targets.length === 1 && targets[0].bay >= BAY_CENTERS.length / 2 ? [undefined, targets[0]] : targets;
    let moving = false;
    for (const [i, cycle] of this.cycles.entries()) {
      const target = wanted[i];
      if (cycle.item && cycle.item.bay !== target?.bay) this.release(i);
      if (target) cycle.item ??= target;
      cycle.next = null;
      cycle.progress = 0;
      const dt = work.running ? seconds : 0;
      if (cycle.item) this.port.drive(i, dt, work.place(cycle.item), 0, work.look(cycle.item), work.kind);
      moving = !!cycle.item || !!this.port.drive(i, dt, null, 0) || moving;
    }
    return moving;
  }

  private pick(queue: CargoContainer[], kind: CraneWork['kind'], bay: number, zone: CargoContainer['zone'], finishing?: CargoContainer) {
    return nextToMove(queue, { bay, zone, kind, finishing, held: this.cycles.flatMap(({ item, next }) => [item, next]) });
  }

  /** Hai cẩu chung đường ray nên luôn giữ thứ tự bay, và làm xong vùng đang làm (hầm hoặc boong) mới sang vùng kia. */
  private assign(queue: CargoContainer[], kind: CraneWork['kind']): void {
    const [left, right] = this.cycles;
    const { zone } = queue[0];
    const bays = queue.filter((c) => c.zone === zone).map((c) => c.bay);
    const start = (cycle: CraneCycle, bay: number | undefined) => {
      if (bay === undefined) return;
      cycle.item = cycle.next?.bay === bay ? cycle.next : this.pick(queue, kind, bay, zone) ?? null;
      cycle.next = null;
      cycle.progress = 0;
    };
    if (!left.item && !right.item) {
      const first = left.next?.bay ?? right.next?.bay ?? bays[0];
      const second = bays.find((bay) => bay !== first);
      if (second !== undefined) {
        start(left, Math.min(first, second));
        start(right, Math.max(first, second));
      } else start(first < BAY_CENTERS.length / 2 ? left : right, first);
    } else if (!left.item && right.item) {
      const { bay: limit } = right.item;
      start(left, left.next?.bay ?? bays.find((bay) => bay < limit));
    } else if (!right.item && left.item) {
      const { bay: limit } = left.item;
      start(right, right.next?.bay ?? bays.find((bay) => bay > limit));
    }
  }
}
