import { describe, expect, it } from 'vitest';
import { Vector3, type Object3D } from 'three';
import { buildFeederHull } from '../containerShip';
import { CraneCrew } from '../craneCrew';
import { bulkSeconds, cranePace, nextToMove } from '../cranePace';
import { buildPortScene } from '../port';
import { ResolutionGovernor } from '../resolutionGovernor';
import { buildScenario } from '../scenarios';
import { cargoZ, containerCenterHeight, overlaps, rowCenterX, type CargoContainer } from '../stowage';
import { bayTurn } from '../workPlan';

const box = (id: number, bay: number, zone: CargoContainer['zone'] = 'hold') => ({ id, bay, zone, row: 0, tier: id, port: 'danang', weight: 10, shade: 0 }) as CargoContainer;

it('nhịp cẩu tăng đúng theo tốc độ đã chọn', () => {
  expect(cranePace(1, false)).toBe(1);
  for (const bulk of [false, true]) for (const rate of [5, 10]) expect(cranePace(rate, bulk)).toBeCloseTo(rate * cranePace(1, bulk));
});

describe('hai cẩu làm hàng', () => {
  const { deckYAt } = buildFeederHull();
  /** Chạy hai cẩu ở 60 khung hình/giây tới khi xong; mọi khung hình đều kiểm tra số container đang treo và hàng trên tàu có đỡ. */
  const play = (kind: 'load' | 'discharge', plan: CargoContainer[], rate: number) => {
    const port = buildPortScene();
    const hanging: Object3D[] = [];
    port.group.traverse((object) => { if (object.name === 'hanging-container') hanging.push(object); });
    const crew = new CraneCrew(port);
    const sign = kind === 'load' ? 1 : -1;
    let queue = [...plan].sort((a, b) => sign * (Number(a.zone === 'deck') - Number(b.zone === 'deck'))
      || bayTurn(a.bay) - bayTurn(b.bay) || a.bay - b.bay || sign * (a.tier - b.tier) || a.row - b.row);
    const below = new Map(plan.map((c) => [c, plan.filter((d) => d.bay === c.bay && d.zone === c.zone && d.row === c.row && d.tier === c.tier - 1 && overlaps(d, c))]));
    const aboard = new Set(kind === 'load' ? [] : plan);
    const seconds = cranePace(rate, true) / 60;
    let frames = 0;
    let most = 0;
    let together = 0;
    // Mỗi cẩu đã thả bao nhiêu, và bao nhiêu khung hình container treo đứng yên vì chờ xe.
    const drops = [0, 0];
    let ahead = 0;
    let stuck = 0;
    const spots = hanging.map(() => new Vector3());
    for (; queue.length && frames < 400_000; frames += 1) {
      const carrying = crew.lifted.length === 2;
      const shown = hanging.map((item) => item.visible);
      const { landed } = crew.advance(seconds, seconds, {
        queue, kind, running: true,
        place: (c) => new Vector3(rowCenterX(c.row), containerCenterHeight(c, deckYAt), cargoZ(c)),
        look: (c) => ({ color: '#ffffff', short: c.feet === 20, id: c.id }),
      });
      hanging.forEach((item, i) => {
        const spot = item.getWorldPosition(new Vector3());
        if (item.visible && shown[i] && spot.distanceTo(spots[i]) < 1e-9) stuck += 1;
        if (shown[i] && !item.visible) drops[i] += 1;
        spots[i] = spot;
      });
      if (carrying && landed.length === 1) ahead += 1;
      most = Math.max(most, crew.lifted.length, hanging.filter((item) => item.visible).length);
      together = Math.max(together, landed.length);
      for (const c of landed) if (kind === 'load') aboard.add(c); else aboard.delete(c);
      if (!landed.length) continue;
      queue = queue.filter((c) => !landed.includes(c));
      for (const c of aboard) for (const d of below.get(c)!) if (!aboard.has(d)) throw new Error('container ' + c.id + ' nằm trên chỗ trống');
    }
    return { left: queue.length, aboard: aboard.size, hooks: hanging.length, most, together, seconds: frames / 60, drops, ahead, stuck: stuck / (2 * frames) };
  };
  const { containers } = buildScenario('good');
  const some = containers.filter((c) => c.bay >= 3 && c.bay <= 5);

  it.each([['load', 4], ['load', 16], ['discharge', 16]] as const)('%s ở tốc độ %i×: mỗi cẩu chỉ treo một container, làm hết hàng, không container nào nằm trên chỗ trống', (kind, rate) => {
    const { left, aboard, hooks, most, together } = play(kind, some, rate);
    expect([left, aboard, hooks]).toEqual([0, kind === 'load' ? some.length : 0, 2]);
    expect(most).toBe(2);
    // Mỗi cẩu nhiều nhất một container trong một khung hình.
    expect(together).toBeLessThanOrEqual(2);
  });

  it.each(['load', 'discharge'] as const)('%s: hai cẩu gắp thả cùng lúc, số lượt gần bằng nhau, container không treo chờ xe', (kind) => {
    const { left, drops, ahead, stuck } = play(kind, containers, 4);
    expect(left).toBe(0);
    expect(drops[0] + drops[1]).toBe(containers.length);
    expect(Math.abs(drops[0] - drops[1])).toBeLessThan(containers.length * 0.05);
    // Hai container thả lệch nhau quá một khung hình.
    expect(ahead).toBeLessThan(5);
    expect(stuck).toBeLessThan(0.06);
  });

  it('thời gian ghi trên bảng khớp với lúc cẩu chạy thật', () => {
    const { seconds } = play('load', containers, 16);
    expect(Math.abs(seconds / bulkSeconds(containers.length, 16) - 1)).toBeLessThan(0.05);
  });

  it('phương án bị hủy giữa chừng thì cẩu buông container và nhận việc mới', () => {
    const port = buildPortScene();
    const crew = new CraneCrew(port);
    const work = (queue: CargoContainer[]) => ({ queue, kind: 'load' as const, running: true, place: () => new Vector3(0, 20, 1.2), look: (c: CargoContainer) => ({ color: '#fff', short: false, id: c.id }) });
    const first = box(0, 3);
    for (let i = 0; i < 2000 && !crew.lifted.length; i += 1) crew.advance(0.1, 0.1, work([first]));
    expect(crew.lifted).toHaveLength(1);
    crew.advance(0.1, 0.1, null);
    expect(crew.lifted).toEqual([]);
    const other = box(5, 4);
    let done: CargoContainer[] = [];
    for (let i = 0; i < 2000 && !done.length; i += 1) done = crew.advance(0.1, 0.1, work([other])).landed;
    expect(done).toEqual([other]);
  });

  it('container cẩu đang giữ thì hàng nằm trên nó phải chờ', () => {
    const queue = [box(0, 2), box(1, 2)];
    const rule = { bay: 2, zone: 'hold', kind: 'load' } as const;
    expect(nextToMove(queue, { ...rule, held: [] })).toBe(queue[0]);
    expect(nextToMove(queue, { ...rule, held: [queue[0]] })).toBeUndefined();
    expect(nextToMove(queue, { ...rule, held: [queue[0]], finishing: queue[0] })).toBe(queue[1]);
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
