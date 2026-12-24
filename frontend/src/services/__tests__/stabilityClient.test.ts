import { describe, expect, it, vi } from 'vitest';
import { buildKnTable } from '../knTable';
import { SCENARIOS, buildScenario } from '../scenarios';
import { StabilityClient } from '../stabilityClient';
import { answer, type StabilityReply, type StabilityRequest, type StabilitySetup } from '../stabilityJob';
import { computeKnCurve, KN_ANGLES, areaBelow, waterlineHeight } from '../stabilityCurves';
import type { Point2 } from '../hydrostatics';
import { evaluate, stations, table } from './helpers';

const setup: StabilitySetup = { table, stations };

/** Worker giả: giữ yêu cầu lại, trả lời khi kiểm thử gọi `reply`. */
function fakeWorker() {
  const jobs: { id: number; request: StabilityRequest }[] = [];
  const worker = {
    onmessage: null as Worker['onmessage'],
    onerror: null as Worker['onerror'],
    terminate: vi.fn(),
    postMessage: (data: { id: number; request: StabilityRequest } | { setup: StabilitySetup }) => { if ('id' in data) jobs.push(data); },
  };
  const reply = () => {
    const job = jobs.shift()!;
    const data: StabilityReply = { id: job.id, result: answer(setup, job.request) };
    worker.onmessage!.call(worker as unknown as Worker, { data } as MessageEvent);
  };
  return { worker, jobs, reply };
}

describe('mặt nước khi tàu nghiêng', () => {
  const volume = (polygons: Point2[][], h: number) => polygons.reduce((sum, p) => sum + areaBelow(p, h) * stations.du, 0);

  it.each(SCENARIOS.map((s) => s.id))('%s: khớp phép chia đôi ở mọi góc', (id) => {
    const { ops } = evaluate(buildScenario(id));
    for (const angle of KN_ANGLES.slice(1)) {
      const sin = Math.sin((angle * Math.PI) / 180);
      const cos = Math.cos((angle * Math.PI) / 180);
      const rotated = stations.polygons.map((p) => p.map(([v, y]): Point2 => [v * cos + y * sin, -v * sin + y * cos]));
      const heights = rotated.flat().map(([, y]) => y);
      const [bottom, top] = [Math.min(...heights), Math.max(...heights)];
      let lo = bottom;
      let hi = top;
      while (hi - lo > 1e-9) {
        const mid = (lo + hi) / 2;
        if (volume(rotated, mid) < ops.volume) lo = mid; else hi = mid;
      }
      expect(Math.abs(waterlineHeight(rotated, stations.du, ops.volume, bottom, top) - (lo + hi) / 2), `${angle}°`).toBeLessThan(1e-6);
    }
  });

  it('thể tích ngoài khả năng của vỏ thì dừng ở đáy hoặc đỉnh', () => {
    const square: Point2[][] = [[[0, 0], [1, 0], [1, 1], [0, 1]]];
    expect(waterlineHeight(square, 1, 5, 0, 1)).toBe(1);
    expect(waterlineHeight(square, 1, 0, 0, 1)).toBe(0);
    expect(waterlineHeight(square, 1, 0.25, 0, 1)).toBeCloseTo(0.25, 6);
  });
});

describe('hàng đợi tính KN', () => {
  it('chỉ giữ yêu cầu mới nhất khi Worker đang bận', () => {
    const { worker, jobs, reply } = fakeWorker();
    const client = new StabilityClient(setup, () => worker);
    const done = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    done.forEach((callback, i) => client.curve(9000 + i * 1000, 8, callback));
    expect(jobs).toHaveLength(1);
    reply();
    expect(jobs).toHaveLength(1);
    reply();
    expect(jobs).toHaveLength(0);
    expect(done.map((callback) => callback.mock.calls.length)).toEqual([1, 0, 0, 1]);
    expect(done[3]).toHaveBeenCalledWith(computeKnCurve(stations, 12000, 8));
  });

  it('bảng KN không chặn đường cong của trạng thái tải', () => {
    const { worker, jobs } = fakeWorker();
    const client = new StabilityClient(setup, () => worker);
    client.knTable(1.025, vi.fn());
    client.curve(9000, 8, vi.fn());
    expect(jobs.map((job) => job.request.kind)).toEqual(['table', 'curve']);
  });

  it('hàng đổi liên tục không làm mất kết quả của phương án đang xếp', () => {
    const { worker, jobs, reply } = fakeWorker();
    const client = new StabilityClient(setup, () => worker);
    const planned = vi.fn();
    client.curve(9000, 8, vi.fn());
    client.curve(18000, 12, planned, 'planned');
    client.curve(9100, 8, vi.fn());
    client.curve(9200, 8, vi.fn());
    while (jobs.length) reply();
    expect(planned).toHaveBeenCalledTimes(1);
    expect(planned).toHaveBeenCalledWith(computeKnCurve(stations, 18000, 12));
  });

  it('không mở được Worker thì tính ngay', () => {
    const client = new StabilityClient(setup, () => { throw new Error('không có Worker'); });
    const done = vi.fn();
    client.curve(10000, 8, done);
    expect(done).toHaveBeenCalledWith(computeKnCurve(stations, 10000, 8));
    const rows = vi.fn();
    client.knTable(1.025, rows);
    expect(rows).toHaveBeenCalledWith(buildKnTable(table, stations, 1.025));
  });

  it('Worker lỗi giữa chừng thì tính lại yêu cầu mới nhất trên luồng chính', () => {
    const { worker } = fakeWorker();
    const client = new StabilityClient(setup, () => worker);
    const [first, last] = [vi.fn(), vi.fn()];
    client.curve(9000, 8, first);
    client.curve(11000, 8, last);
    worker.onerror!.call(worker as unknown as Worker, {} as ErrorEvent);
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('đã đóng thì không trả kết quả cũ', () => {
    const { worker, reply } = fakeWorker();
    const client = new StabilityClient(setup, () => worker);
    const done = vi.fn();
    client.curve(9000, 8, done);
    client.dispose();
    reply();
    expect(done).not.toHaveBeenCalled();
  });
});
