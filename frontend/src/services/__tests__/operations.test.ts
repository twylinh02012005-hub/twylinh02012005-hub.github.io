import { afterEach, describe, expect, it, vi } from 'vitest';
import reducer, * as plan from '../../features/stowage/stowageSlice';
import type { StowageState } from '../../features/stowage/stowageSlice';
import { validateBayPlan } from '../bayValidation';
import { LESSONS } from '../lessons';
import { SCENARIOS } from '../scenarios';
import { randomCargoWeight } from '../stowage';
import { ballastFraction } from '../tanks';
import { workPlan } from '../workPlan';
import { mulberry } from './random';

const init = () => reducer(undefined, { type: 'init' });
const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);

/** Hàng trên tàu cộng hàng đang chờ cẩu; hàng chờ dỡ vẫn còn trên tàu nên không cộng thêm. */
const aboard = plan.cargoAfterLoading;

describe('khối lượng ngẫu nhiên', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('số nguyên từ 4 đến 28 t', () => {
    const random = vi.spyOn(Math, 'random');
    expect([0, 0.5, 0.999999].map((r) => { random.mockReturnValue(r); return randomCargoWeight(); })).toEqual([4, 16, 28]);
  });
  it('container mới nhận khối lượng vừa rút, container đã xếp giữ nguyên', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.2);
    let s = run(init(), plan.setCraneSpeed(0), plan.setCargoOptions({ randomWeight: true }),
      plan.setNewWeight(randomCargoWeight()), plan.planClick({ bay: 3, row: 4 }));
    random.mockReturnValue(0.8);
    s = run(s, plan.setNewWeight(randomCargoWeight()), plan.loadAt({ bay: 3, row: 5, zone: 'hold' }));
    expect(s.containers.map((c) => c.weight)).toEqual([9, 24]);
    // Reducer không tự rút số: không gọi hàm trên thì khối lượng không đổi.
    random.mockClear();
    s = run(s, plan.loadAt({ bay: 3, row: 6, zone: 'hold' }), plan.setPlanMode('move'), plan.moveContainer({ id: s.containers[0].id, bay: 3, row: 3 }));
    expect(s.containers.map((c) => c.weight).sort((a, b) => a - b)).toEqual([9, 24, 24]);
    expect(random).not.toHaveBeenCalled();
  });
});

describe('nắp hầm từng bay', () => {
  const closed = (s: StowageState) => Array.from({ length: 8 }, (_, bay) => plan.hatchClosed(s, bay));
  const only = (bay: number) => Array.from({ length: 8 }, (_, i) => i === bay);
  const load = (zone: 'hold' | 'deck') => plan.loadAt({ bay: 3, row: 4, zone });
  it('xếp lên boong: chỉ nắp của bay đó đóng, từ lúc cẩu đang đưa hàng tới', () => {
    const lifting = run(init(), load('deck'));
    expect(lifting.lift).not.toBeNull();
    expect(closed(lifting)).toEqual(only(3));
    const landed = run(lifting, plan.completeCrane());
    expect(landed.containers).toHaveLength(1);
    expect(closed(landed)).toEqual(only(3));
  });
  it('dỡ hết hàng boong thì nắp mở lại', () => {
    const s = run(init(), load('deck'), plan.completeCrane());
    const lifting = run(s, plan.dischargeContainer(s.containers[0].id));
    expect(closed(lifting)).toEqual(only(3));
    expect(closed(run(lifting, plan.completeCrane()))).toEqual(only(-1));
  });
  it('công tắc đóng: nắp chỉ mở khi cẩu đang làm hàng trong hầm của bay', () => {
    const lifting = run(init(), plan.setHatchOpen(false), load('hold'));
    expect(closed(lifting)).toEqual(only(3).map((v) => !v));
    expect(closed(run(lifting, plan.completeCrane())).every(Boolean)).toBe(true);
  });
  it('nạp kịch bản: bay còn hàng hầm chờ cẩu thì nắp chưa đóng', () => {
    const lifting = run(init(), plan.applyScenario({ id: 'good', animate: true }));
    expect(closed(lifting).some(Boolean)).toBe(false);
    const done = run(lifting, plan.completeCrane());
    for (let bay = 0; bay < 8; bay += 1) {
      expect(plan.hatchClosed(done, bay)).toBe(done.containers.some((c) => c.bay === bay && c.zone === 'deck'));
    }
  });
});

describe('vùng xếp hàng áp dụng khi nạp cả phương án', () => {
  const zones = (s: StowageState) => [...new Set(s.containers.map((c) => c.zone))];
  const place = (placement: 'auto' | 'hold' | 'deck') => plan.setCargoOptions({ placement });
  const bulk = {
    'kịch bản': plan.applyScenario({ id: 'good', animate: false }),
    'bài học': plan.applyLesson({ id: 'practical-plan', animate: false }),
    'xếp tự động': plan.runAutoStow(),
  };
  it.each(Object.entries(bulk))('%s: chọn Hầm hoặc Boong thì chỉ xếp vùng đó', (_name, action) => {
    for (const zone of ['hold', 'deck'] as const) {
      const s = run(init(), plan.setCraneSpeed(0), place(zone), action);
      expect(zones(s)).toEqual([zone]);
      expect(validateBayPlan(s.containers)).toEqual([]);
    }
  });
  it('Hầm cộng Boong bằng đúng kịch bản Tự động', () => {
    const count = (zone: 'auto' | 'hold' | 'deck') => run(init(), place(zone), bulk['kịch bản']).containers.length;
    expect(count('hold') + count('deck')).toBe(count('auto'));
  });
  it('mọi kịch bản và bài học có hàng: Tự động xếp cả hầm và boong, chọn Hầm hoặc Boong thì chỉ xếp vùng đó', () => {
    const actions = [
      ...SCENARIOS.filter((x) => x.id !== 'ballast').map(({ id }) => plan.applyScenario({ id, animate: false })),
      ...LESSONS.filter((x) => x.id !== 'ballast').map(({ id }) => plan.applyLesson({ id, animate: false })),
    ];
    for (const action of actions) {
      const zonesFor = (zone: 'auto' | 'hold' | 'deck') => zones(run(init(), place(zone), action)).sort().join();
      const { id } = action.payload as { id: string };
      expect([id, zonesFor('auto'), zonesFor('hold'), zonesFor('deck')]).toEqual([id, 'deck,hold', 'hold', 'deck']);
    }
  });
});

describe('nạp cả phương án bằng cẩu', () => {
  it('mỗi lượt cẩu xếp đúng một container, không treo hàng', () => {
    let s = run(init(), plan.applyScenario({ id: 'good', animate: true }));
    let trips = 0;
    while (s.lift) {
      s = run(s, plan.landCargoAt(s.lift.queue[0].id));
      trips += 1;
      expect(s.containers).toHaveLength(trips);
      if (trips % 50 === 0) expect(validateBayPlan(s.containers)).toEqual([]);
    }
    expect(trips).toBe(706);
  }, 30_000);
  it('dỡ theo cảng cũng từng container, xong thì hết hàng của cảng đó', () => {
    let s = run(init(), plan.applyScenario({ id: 'good', animate: false }), plan.dischargePort('danang'));
    const others = s.containers.filter((c) => c.port !== 'danang').length;
    let left = s.containers.length;
    expect(s.lift?.total).toBe(left - others);
    while (s.lift) {
      s = run(s, plan.landCargoAt(s.lift.queue[0].id));
      left -= 1;
      expect(s.containers).toHaveLength(left);
      if (left % 20 === 0) expect(validateBayPlan(s.containers)).toEqual([]);
    }
    expect(left).toBe(others);
  }, 30_000);
  it('sơ đồ bay luôn hiện ô trống khi xếp và dỡ, chỉ ẩn khi người dùng bỏ chọn', () => {
    const steps = (s: ReturnType<typeof init>) => {
      const seen = [s = run(s, plan.applyScenario({ id: 'good', animate: true }))];
      seen.push(s = run(s, plan.landCargo()), s = run(s, plan.completeCrane()));
      seen.push(s = run(s, plan.dischargePort('danang')), s = run(s, plan.landCargo()), s = run(s, plan.completeCrane()));
      seen.push(s = run(s, plan.undo()), run(s, plan.clearCargo()));
      return new Set(seen.map(({ compactPlan }) => compactPlan));
    };
    expect(steps(init())).toEqual(new Set([false]));
    expect(steps(run(init(), plan.setCompactPlan(true)))).toEqual(new Set([true]));
  });
  it('xếp tay thì mỗi lượt vẫn một container', () => {
    let s = run(init(), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.loadAt({ bay: 3, row: 5, zone: 'hold' }));
    s = run(s, plan.landCargoAt(s.lift!.queue[0].id));
    expect(s.containers).toHaveLength(1);
  });
  it('nạp kịch bản khác khi cẩu đang chạy thì thay hẳn lượt cũ', () => {
    const s = run(init(), plan.applyScenario({ id: 'good', animate: true }), plan.applyScenario({ id: 'partial', animate: false }));
    expect(s.lift).toBeNull();
    expect(s.scenarioId).toBe('partial');
    expect(s.containers).toEqual(run(init(), plan.applyScenario({ id: 'partial', animate: false })).containers);
  });
});

/** Lựa chọn trỏ tới hàng không còn trên tàu và không chờ cẩu. */
const brokenRefs = (s: StowageState) => {
  const cargo = [...s.containers, ...(s.lift?.queue ?? [])];
  return [
    s.selectedId !== null && !cargo.some((c) => c.id === s.selectedId) && `selectedId ${s.selectedId}`,
    s.moveSource && !cargo.some((c) => c.bay === s.moveSource!.bay && c.row === s.moveSource!.row) && 'moveSource',
  ].filter(Boolean);
};

describe('hoàn tác rồi làm lại', () => {
  const start = run(init(), plan.setCraneSpeed(0), plan.applyScenario({ id: 'good', animate: false }));
  const top = start.containers.find((c) => plan.isContainerAccessible(start, c))!;
  const load = ({ containers, ballastFill, tankFills, density }: StowageState) =>
    ({ containers: [...containers].sort((a, b) => a.id - b.id), ballastFill, tankFills, density });
  it.each([
    ['dỡ một container', plan.dischargeContainer(top.id)],
    ['dỡ theo cảng', plan.dischargePort('danang')],
    ['dỡ toàn bộ', plan.clearCargo()],
    ['chỉnh nước dằn', plan.setBallastFill(0.42)],
    ['đổi tỷ trọng', plan.setDensity(1)],
    ['nạp kịch bản khác', plan.applyScenario({ id: 'partial', animate: false })],
  ] as const)('%s', (_name, action) => {
    const done = run(start, action);
    const back = run(done, plan.undo());
    expect(load(done)).not.toEqual(load(start));
    expect(load(back)).toEqual(load(start));
    expect(load(run(back, action))).toEqual(load(done));
  });
});

describe('thao tác liên tiếp', () => {
  it.each(Array.from({ length: 8 }, (_, i) => i + 1))('chuỗi ngẫu nhiên %i không làm hỏng sơ đồ bay', seed => {
    const random = mulberry(seed);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
    let state = init();
    const trail: string[] = [];
    for (let step = 0; step < 120; step += 1) {
      const target = { bay: Math.floor(random() * 8), row: Math.floor(random() * 10) };
      const action = pick([
        () => plan.loadAt({ ...target, zone: pick(['deck', 'hold'] as const), half: pick(['bow', 'stern', undefined] as const) }),
        () => plan.loadAt({ ...target, zone: 'hold' }),
        () => plan.planClick(target),
        () => plan.setPlanMode(pick(['add', 'remove', 'move'] as const)),
        () => plan.setCargoOptions({ feet: pick([20, 40] as const) }),
        () => plan.setHatchOpen(random() < .5),
        () => plan.setCraneSpeed(pick([0, 1, 5, 10, 20] as const)),
        () => plan.landCargo(),
        () => plan.landCargo(),
        () => plan.completeCrane(),
        () => plan.seekCrane(Math.floor(random() * 1.2 * ((state.lift?.total ?? state.lastRun?.order.length ?? 0) + 1))),
        () => plan.pauseCrane(),
        () => plan.landNext(Math.ceil(random() * 30)),
        () => plan.dischargeContainer(pick(state.containers)?.id ?? 0),
        () => plan.moveContainer({ id: pick(state.containers)?.id ?? 0, ...target, half: pick(['bow', 'stern', undefined] as const) }),
        () => plan.dischargePort(pick(['danang', 'haiphong', 'hongkong'] as const)),
        () => plan.undo(),
        () => plan.selectContainer(pick(state.containers)?.id ?? null),
        () => plan.setBallastFill(random()),
        () => plan.setDensity(pick([1, 1.012, 1.025] as const)),
        () => random() < .15 ? plan.applyScenario({ id: pick(SCENARIOS).id, animate: random() < .5 }) : plan.landCargo(),
        () => random() < .15 ? plan.applyLesson({ id: pick(LESSONS).id, animate: random() < .5 }) : plan.landCargo(),
        () => random() < .1 ? plan.runAutoStow() : plan.landCargo(),
        () => random() < .1 ? plan.clearCargo() : plan.landCargo(),
      ])();
      trail.push(`${action.type} ${JSON.stringify(action.payload)}`);
      const before = aboard(state).length;
      const discharging = (state.lift ?? state.lastRun)?.kind === 'discharge';
      state = reducer(state, action);
      const cargo = aboard(state);
      const where = trail.slice(-4).join('\n');
      expect(new Set(cargo.map(c => c.id)).size, `trùng mã\n${where}`).toBe(cargo.length);
      expect(validateBayPlan(cargo).map(i => i.message), where).toEqual([]);
      expect(brokenRefs(state), where).toEqual([]);
      if (state.lift) expect(state.lift.done.length + state.lift.queue.length, where).toBe(state.lift.total);
      const water = [state.ballastFill, state.density, state.newWeight, ...Object.values(state.tankFills ?? {})];
      expect(water.every(Number.isFinite), `số hỏng\n${where}`).toBe(true);
      if (state.tankFills) expect(ballastFraction(state.tankFills), `mức dằn lệch với két\n${where}`).toBeCloseTo(state.ballastFill, 6);
      if (/loadAt|land|completeCrane|setCraneSpeed|seekCrane|pauseCrane/.test(action.type) && !discharging && state.lift?.kind !== 'discharge')
        expect(cargo.length, `mất hàng\n${where}`).toBeGreaterThanOrEqual(before);
    }
  }, 120_000);

  it('không nhận hàng mới khi cẩu đang dỡ', () => {
    let s = run(init(), plan.setCraneSpeed(0), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.setCraneSpeed(1));
    s = run(s, plan.dischargeContainer(s.containers[0].id), plan.loadAt({ bay: 4, row: 4, zone: 'hold' }));
    expect(s.lift?.queue).toHaveLength(1);
    expect(s.notice?.text).toMatch(/Chờ cẩu/);
  });

  it('hoàn tác khi cẩu đang xếp dở trả lại đủ hàng', () => {
    const s = run(init(), plan.applyScenario({ id: 'good', animate: true }), plan.landCargo(), plan.runAutoStow(), plan.undo());
    const full = run(init(), plan.applyScenario({ id: 'good', animate: false }));
    expect(s.containers).toHaveLength(full.containers.length);
  });

  it('báo lý do khi thao tác không thực hiện được', () => {
    let s = run(init(), plan.applyScenario({ id: 'good', animate: false }), plan.setNotice(null), plan.setPlanMode('remove'));
    const bay = s.containers.find(c => c.zone === 'deck' && s.containers.some(h => h.zone === 'hold' && h.bay === c.bay && h.row === c.row))!;
    s = run(s, plan.setCraneSpeed(0));
    const before = s.containers.length;
    s = run(s, plan.planClick({ bay: bay.bay, row: bay.row }));
    // Nắp của bay có hàng boong đang đóng nên lần bấm này dỡ hàng trên boong.
    expect(s.containers).toHaveLength(before - 1);
    expect(s.containers.filter(c => c.zone === 'hold')).toHaveLength(run(init(), plan.applyScenario({ id: 'good', animate: false })).containers.filter(c => c.zone === 'hold').length);
    // Hàng hầm không lấy ra được khi hàng của hàng khác còn nằm trên nắp hầm.
    const covered = run(init(), plan.setCraneSpeed(0), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.loadAt({ bay: 3, row: 5, zone: 'deck' }),
      plan.setNotice(null), plan.setPlanMode('remove'), plan.planClick({ bay: 3, row: 4 }));
    expect(covered.containers).toHaveLength(2);
    expect(covered.notice?.text).toMatch(/trên nắp hầm/);
    expect(run(init(), plan.dischargePort('danang')).notice?.text).toMatch(/Đà Nẵng/);
  });
});

it('đa cảng: hàng quá cảnh đã ở trên tàu, cẩu chỉ xếp hàng tại Cát Lái', () => {
  const s = run(init(), plan.applyScenario({ id: 'multiport', animate: true }));
  const transit = s.containers.length;
  expect(transit).toBeGreaterThan(0);
  expect(s.containers.every((c) => c.zone === 'hold' && c.port === 'hongkong' && c.origin !== 'Cát Lái')).toBe(true);
  expect(s.lift!.queue.every((c) => c.origin === 'Cát Lái')).toBe(true);
  expect(run(s, plan.completeCrane()).containers).toHaveLength(transit + s.lift!.total);
});

it('trình tự xếp dỡ khớp với hàng chờ của cẩu', () => {
  const s = run(init(), plan.applyScenario({ id: 'good', animate: true }));
  const rows = workPlan(s.lift!.queue, 'Cát Lái');
  expect(rows.map((r) => r.id)).toEqual(['hold', 'deck', 'danang', 'haiphong', 'hongkong']);
  expect(rows[0].count + rows[1].count).toBe(s.lift!.total);
  expect(rows.slice(2).reduce((n, r) => n + r.count, 0)).toBe(s.lift!.total);
  for (const zone of ['hold', 'deck'] as const) {
    const turns = s.lift!.queue.filter((c) => c.zone === zone).map((c) => rows.find((r) => r.id === zone)!.cells[c.bay]!.turn);
    expect(turns).toEqual([...turns].sort((a, b) => a - b));
  }
  expect(rows[0].cells.map((c) => c!.turn)).toEqual([4, 3, 2, 1, 1, 2, 3, 4]);
});


