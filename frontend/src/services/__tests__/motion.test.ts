import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { CargoStream, CLEAR_Y, FLIGHT_SECONDS, flightPoint, LANE_Y, overLaneSeconds } from '../cargoStream';
import { bulkSeconds, cranePace, MAX_PACE, nextToMove } from '../cranePace';
import { ResolutionGovernor } from '../resolutionGovernor';
import { buildScenario } from '../scenarios';
import { overlaps, type CargoContainer } from '../stowage';

const box = (id: number, bay: number, zone: CargoContainer['zone'] = 'hold') => ({ id, bay, zone, row: 0, tier: id, port: 'danang', weight: 10, shade: 0 }) as CargoContainer;

describe('nhịp cẩu', () => {
  it('cẩu không chạy nhanh hơn mức mắt nhìn mượt, phần dư thành dòng container', () => {
    expect(cranePace(1, false)).toEqual({ pace: 1, gap: Infinity });
    for (const rate of [1, 4, 16]) {
      expect(cranePace(rate, true).pace).toBe(MAX_PACE);
      expect(cranePace(rate, true).gap).toBeLessThan(0.5);
    }
  });

  it('ước tính thời gian xếp cả tàu khớp số đo trên trình duyệt', () => {
    // Đo với 716 container: 16× hết 31,5 s; 1× là 0,186 s và 4× là 0,057 s mỗi container.
    expect(bulkSeconds(716, 16)).toBeCloseTo(31.5, -1);
    expect((bulkSeconds(716, 1) - bulkSeconds(0, 1)) / 716).toBeCloseTo(0.186, 2);
    expect((bulkSeconds(716, 4) - bulkSeconds(0, 4)) / 716).toBeCloseTo(0.057, 2);
  });
});

describe('dòng container', () => {
  const lane = new Vector3(25, LANE_Y, 10);

  it('đi từ làn xe tới đúng ô, qua trên hàng boong, không nhảy quãng', () => {
    for (const to of [new Vector3(-10, 4, 14), new Vector3(8, 27, 0)]) {
      expect(flightPoint(lane, to, 0).distanceTo(lane)).toBeLessThan(1e-6);
      expect(flightPoint(lane, to, 1).distanceTo(to)).toBeLessThan(1e-6);
      let last = lane.clone();
      let highest = 0;
      for (let t = 0; t <= 1; t += 1 / 60 / FLIGHT_SECONDS) {
        const at = flightPoint(lane, to, t);
        expect(at.distanceTo(last)).toBeLessThan(1.6);
        highest = Math.max(highest, at.y);
        last = at;
      }
      expect(highest).toBeGreaterThan(CLEAR_Y - 3);
    }
  });

  it('nhận container đang treo trên làn từ cẩu: tiếp tục từ đúng chỗ đó', () => {
    for (const cell of [new Vector3(-10, 4, 14), new Vector3(8, 27, 0)]) {
      const at = flightPoint(lane, cell, 1 - overLaneSeconds(lane, cell) / FLIGHT_SECONDS);
      expect(Math.abs(at.x - lane.x)).toBeLessThan(2);
      expect(CLEAR_Y - at.y).toBeLessThan(2.5);
    }
  });

  it('hai container liền nhau trong dòng nhanh nhất không chạm nhau khi còn trên cầu tàu', () => {
    const { gap } = cranePace(16, true);
    const to = new Vector3(-10, 6, 10);
    for (let t = 0; t < 0.6; t += 0.01) {
      const a = flightPoint(lane, to, t);
      const b = flightPoint(lane, to, t + gap / FLIGHT_SECONDS);
      expect(Math.max(Math.abs(a.x - b.x) / 2.44, Math.abs(a.y - b.y) / 2.59)).toBeGreaterThan(1);
    }
  });

  /** Chạy dòng của từng bay tới hết; kiểm tra mọi lúc hàng trên tàu đều có đỡ. */
  const play = (kind: 'load' | 'discharge') => {
    const { containers } = buildScenario('nearfull');
    const plan = containers.filter((c) => c.bay < 3);
    let queue = [...plan].sort((a, b) => (kind === 'load' ? 1 : -1) * (Number(a.zone === 'deck') - Number(b.zone === 'deck') || a.tier - b.tier) || a.bay - b.bay);
    const below = new Map(plan.map((c) => [c, plan.filter((d) => d.bay === c.bay && d.zone === c.zone && d.row === c.row && d.tier === c.tier - 1 && overlaps(d, c))]));
    const aboard = new Set(kind === 'load' ? [] : plan);
    const stream = new CargoStream();
    let seen = 0;
    for (let frame = 0; queue.length && frame < 5000; frame += 1) {
      const done = stream.advance(1 / 60);
      const next = nextToMove(queue, { bay: queue[0].bay, zone: queue[0].zone, kind, airborne: stream.airborne, held: [] });
      if (next && frame % 3 === 0) {
        stream.launch(next, 0, '#fff', kind);
        seen += 1;
        if (kind === 'discharge') done.push(next);
      }
      for (const c of done) if (kind === 'load') aboard.add(c); else aboard.delete(c);
      if (!done.length) continue;
      queue = queue.filter((c) => !done.includes(c));
      for (const c of aboard) for (const d of below.get(c)!) if (!aboard.has(d)) throw new Error('container ' + c.id + ' nằm trên chỗ trống');
    }
    stream.dispose();
    return { left: queue.length, seen, total: plan.length, aboard: aboard.size };
  };

  it.each(['load', 'discharge'] as const)('%s: container nào cũng bay qua cẩu, không lúc nào nằm trên chỗ trống', (kind) => {
    const { left, seen, total, aboard } = play(kind);
    expect([left, seen, aboard]).toEqual([0, total, kind === 'load' ? total : 0]);
  });

  it('container cẩu đang giữ thì hàng nằm trên nó phải chờ', () => {
    const queue = [box(0, 2), box(1, 2)];
    const rule = { bay: 2, zone: 'hold', kind: 'load', airborne: new Set<CargoContainer>() } as const;
    expect(nextToMove(queue, { ...rule, held: [] })).toBe(queue[0]);
    expect(nextToMove(queue, { ...rule, held: [queue[0]] })).toBeUndefined();
    expect(nextToMove(queue, { ...rule, airborne: new Set([queue[0]]), held: [] })).toBe(queue[1]);
    expect(nextToMove(queue, { ...rule, kind: 'discharge', held: [] })).toBe(queue[1]);
  });
});

describe('tự chỉnh độ phân giải', () => {
  /** Chạy với nhịp khung hình do máy vẽ được ở từng độ phân giải. */
  const play = (governor: ResolutionGovernor, frame: (scale: number, i: number) => number, count = 1500) => {
    for (let i = 0; i < count; i += 1) governor.sample(frame(governor.scale, i));
    return governor.scale;
  };

  it('máy đủ nhanh, thỉnh thoảng khựng vì việc khác: giữ nét nhất', () => {
    expect(play(new ResolutionGovernor(), (_, i) => (i % 5 === 0 ? 33.3 : 16.7))).toBe(1);
  });

  it('máy yếu: hạ vừa đủ để đều 60 khung/giây rồi giữ nguyên', () => {
    const governor = new ResolutionGovernor();
    const frame = (scale: number, i: number) => (scale > 0.8 ? [16.7, 33.3][i % 2] : 16.7);
    const scale = play(governor, frame);
    expect(scale).toBeLessThan(0.8);
    expect(scale).toBeGreaterThan(0.6);
    expect(play(governor, frame)).toBe(scale);
  });

  it('hạ độ phân giải không giúp gì thì trả lại hình nét và thôi thử', () => {
    const governor = new ResolutionGovernor();
    expect(play(governor, () => 33.3)).toBe(1);
    expect(governor.sample(33.3)).toBe(false);
    governor.reset();
    expect(play(governor, () => 33.3, 90)).toBeLessThan(1);
  });
});
