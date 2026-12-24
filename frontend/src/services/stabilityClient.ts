import type { KnPoint, KnRow } from '../types/ship';
import { answer, type StabilityReply, type StabilityRequest, type StabilitySetup } from './stabilityJob';

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;
/** Đường KN của trạng thái đang có và của phương án khi xếp xong xếp hàng riêng, không thay chỗ nhau. */
type Lane = StabilityRequest['kind'] | 'planned';
interface Job {
  id: number;
  lane: Lane;
  request: StabilityRequest;
  done: (result: StabilityReply['result']) => void;
}

/**
 * Hàng đợi tính KN cho một hình dáng vỏ. Mỗi loại yêu cầu chỉ có một lượt đang chạy và một lượt chờ:
 * yêu cầu mới thay yêu cầu đang chờ, nên khi cẩu làm hàng nhanh không bị dồn việc.
 * Trình duyệt không mở được Worker, hoặc Worker lỗi, thì tính ngay trên luồng chính.
 */
export class StabilityClient {
  private worker: WorkerLike | null = null;
  private nextId = 1;
  private running = new Map<Lane, Job>();
  private waiting = new Map<Lane, Job>();

  constructor(private readonly setup: StabilitySetup, open: () => WorkerLike = openWorker) {
    try {
      const worker = open();
      worker.onmessage = ({ data }: MessageEvent<StabilityReply>) => this.finish(data);
      worker.onerror = () => this.fallBack();
      worker.postMessage({ setup });
      this.worker = worker;
    } catch {
      this.worker = null;
    }
  }

  curve(volume: number, kg: number, done: (points: KnPoint[]) => void, lane: 'curve' | 'planned' = 'curve'): void {
    this.submit({ kind: 'curve', volume, kg }, done as Job['done'], lane);
  }

  knTable(density: number, done: (rows: KnRow[]) => void): void {
    this.submit({ kind: 'table', density }, done as Job['done']);
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.running.clear();
    this.waiting.clear();
  }

  private submit(request: StabilityRequest, done: Job['done'], lane: Lane = request.kind): void {
    const job = { id: this.nextId++, lane, request, done };
    if (!this.worker) done(answer(this.setup, request));
    else if (this.running.has(lane)) this.waiting.set(lane, job);
    else this.start(job);
  }

  private start(job: Job): void {
    this.running.set(job.lane, job);
    this.worker!.postMessage({ id: job.id, request: job.request });
  }

  private finish({ id, result }: StabilityReply): void {
    const job = [...this.running.values()].find((item) => item.id === id);
    if (!job) return;
    const { lane } = job;
    this.running.delete(lane);
    const next = this.waiting.get(lane);
    this.waiting.delete(lane);
    if (next) this.start(next);
    // Vẫn trả kết quả đã xong: khi hàng đổi liên tục, số liệu trên bảng tiếp tục nhích theo.
    job.done(result);
  }

  private fallBack(): void {
    this.worker?.terminate();
    this.worker = null;
    const jobs = new Map([...this.running, ...this.waiting]);
    this.running.clear();
    this.waiting.clear();
    for (const job of jobs.values()) job.done(answer(this.setup, job.request));
  }
}

function openWorker(): WorkerLike {
  return new Worker(new URL('./stability.worker.ts', import.meta.url), { type: 'module' });
}
