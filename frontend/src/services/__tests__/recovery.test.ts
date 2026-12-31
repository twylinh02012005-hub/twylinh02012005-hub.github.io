import { BALLAST_SEQUENCE, ballastTonnes, CONSUMABLE_FILL } from '../tanks';
import { MAX_STERN_TRIM } from '../safetyAssessment';
import { afterEach, describe, expect, it, vi } from 'vitest';
import reducer, * as plan from '../../features/stowage/stowageSlice';
import type { StowageState } from '../../features/stowage/stowageSlice';
import { overstowed } from '../autoStow';
import { validateBayPlan } from '../bayValidation';
import { isPlanData } from '../planData';
import { LESSONS } from '../lessons';
import { buildScenario, SCENARIOS } from '../scenarios';
import { overloadedStacks, type CargoContainer } from '../stowage';
import { evaluate } from './helpers';

const init = () => reducer(undefined, { type: 'init' });
const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);
const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'hold', port: 'danang', feet: 40, weight: 20, shade: 0, ...over });
const withCargo = (containers: CargoContainer[]) => run(init(), plan.loadPlan({ containers, density: 1.025 }), plan.setNotice(null));
const ballast = buildScenario('ballast');
const check = (containers: CargoContainer[], id: string) =>
  evaluate({ ...ballast, containers }).safety.checks.find((c) => c.id === id);

function storage(values: Record<string, string> = {}) {
  const data = new Map(Object.entries(values));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('tải trên một chồng', () => {
  const stack = (weight: number, feet: 20 | 40 = 40) => Array.from({ length: 5 }, (_, tier) => box(tier + 1, { tier, weight, feet, half: feet === 20 ? 'bow' : undefined }));
  it('đúng giới hạn thì đạt, vượt thì không đạt và nêu rõ chồng nào', () => {
    expect(overloadedStacks(stack(24, 20))).toEqual([]);
    expect(overloadedStacks(stack(30, 20))).toEqual([{ bay: 3, row: 4, zone: 'hold', load: 150 }]);
    expect(overloadedStacks(stack(30))).toEqual([]);
    expect(check(stack(24, 20), 'stack-load')?.level).toBe('pass');
    const bad = check(stack(30, 20), 'stack-load');
    expect(bad?.level).toBe('fail');
    expect(bad?.message).toMatch(/Bay 18, Row 02, trong hầm 150 t, giới hạn 120 t/);
  });
  it('boong chịu ít hơn hầm', () => {
    const deck = stack(17, 20).map((c) => ({ ...c, zone: 'deck' as const }));
    expect(overloadedStacks(deck)[0]?.load).toBe(85);
  });
});

describe('hàng bị nắp hầm chặn', () => {
  const blocked = [box(1), box(2, { zone: 'deck', row: 8, port: 'hongkong' })];
  it('hàng boong ở hàng khác của cảng ghé sau vẫn chặn hàng trong hầm', () => {
    expect(overstowed(blocked).map((c) => c.id)).toEqual([1]);
    expect(check(blocked, 'restow')?.level).toBe('warn');
    expect(overstowed([box(1), box(2, { zone: 'deck', row: 8, bay: 4, port: 'hongkong' })])).toEqual([]);
    expect(overstowed([box(1, { port: 'hongkong' }), box(2, { zone: 'deck', row: 8 })])).toEqual([]);
  });
  it('dỡ theo cảng báo số container phải đảo chuyển và ghi vào nhật ký', () => {
    const s = run(withCargo(blocked), plan.dischargePort('danang'));
    expect(s.containers.map((c) => c.id)).toEqual([2]);
    expect(s.lift).toBeNull();
    expect(s.notice?.warning).toMatch(/1 container/);
    expect(s.log[0].label).toMatch(/đảo chuyển 1 container/);
  });
  it('hàng nằm trên trong cùng chồng cũng tính, kể cả hàng tựa lên hàng phải nhấc', () => {
    const cargo = [
      box(1, { feet: 20, half: 'bow' }), box(2, { feet: 20, half: 'stern', port: 'hongkong' }),
      box(3, { tier: 1, port: 'haiphong' }), box(4, { tier: 2, port: 'hongkong' }),
    ];
    expect(plan.rehandledFor(cargo, 'danang').map((c) => c.id)).toEqual([3, 4]);
    const stacked = run(withCargo([box(1), box(2, { tier: 1, port: 'hongkong' })]), plan.dischargePort('danang'));
    expect(stacked.notice?.warning).toMatch(/1 container của cảng khác/);
    expect(validateBayPlan(stacked.containers)).toEqual([]);
  });
  it('không có gì đè lên thì cẩu dỡ như thường, không cảnh báo', () => {
    const s = run(withCargo([box(1, { port: 'hongkong' }), box(2, { tier: 1 })]), plan.dischargePort('danang'));
    expect(s.lift?.total).toBe(1);
    expect(s.notice).toBeNull();
  });
  it('cẩu đang xếp thì báo chờ, không báo hết hàng', () => {
    const s = run(init(), plan.applyScenario({ id: 'good', animate: true }), plan.dischargePort('danang'));
    expect(s.notice?.text).toMatch(/Chờ cẩu/);
  });
});

describe('hoàn tác nước dằn và tỷ trọng', () => {
  it('hoàn tác riêng nước dằn, hàng giữ nguyên; kéo thanh trượt nhiều bước là một lần', () => {
    const loaded = run(init(), plan.setCraneSpeed(0), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }));
    const edited = run(loaded, plan.setBallastFill(.5), plan.setBallastFill(.6), plan.setBallastFill(.7));
    const back = run(edited, plan.undo());
    expect(back.containers).toHaveLength(1);
    expect([back.ballastFill, back.tankFills]).toEqual([loaded.ballastFill, loaded.tankFills]);
    expect(run(back, plan.undo()).containers).toHaveLength(0);
  });
  it('xếp hàng sau khi chỉnh nước dằn: hoàn tác hàng không làm mất mức nước', () => {
    const s = run(init(), plan.setCraneSpeed(0), plan.setBallastFill(.5), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.undo());
    expect(s.containers).toHaveLength(0);
    expect(s.ballastFill).toBe(.5);
    expect(run(s, plan.undo()).ballastFill).toBe(init().ballastFill);
  });
  it('tỷ trọng và nước dằn là hai bước riêng; hoàn tác lúc cẩu đang chạy không hủy lượt cẩu', () => {
    const s = run(init(), plan.applyScenario({ id: 'good', animate: true }), plan.setBallastFill(.5), plan.setDensity(1));
    const back = run(s, plan.undo());
    expect([back.density, back.ballastFill]).toEqual([1.025, .5]);
    expect(back.lift?.total).toBe(s.lift?.total);
  });
  it('đặt lại đúng giá trị cũ thì không thêm bước hoàn tác', () => {
    const s = init();
    expect(run(s, plan.setBallastFill(s.ballastFill), plan.setDensity(s.density)).history).toHaveLength(0);
  });
});

it('dỡ toàn bộ thì không còn ghi tên bài học', () => {
  const s = run(init(), plan.applyLesson({ id: 'practical-plan', animate: false }), plan.clearCargo());
  expect([s.lessonId, s.containers.length]).toEqual([null, 0]);
});

describe('dỡ hết hàng thì bơm nước dằn', () => {
  const plans = [
    ...SCENARIOS.map(({ id }) => [id, plan.applyScenario({ id, animate: false })] as const),
    ...LESSONS.map(({ id }) => ['bài ' + id, plan.applyLesson({ id, animate: false })] as const),
  ];
  it.each(plans)('%s: dỡ toàn bộ xong tàu đạt mọi mục, hoàn tác thì trả lại hàng và nước dằn', (_name, load) => {
    const loaded = run(init(), load);
    const s = run(loaded, plan.clearCargo());
    if (!loaded.containers.length) return;
    expect(evaluate(s).safety.checks.filter((c) => c.level !== 'pass')).toEqual([]);
    // Nằm cầu: ít nước hơn nhiều, chỉ còn các mục phải lo trước khi rời bến.
    const berth = run(loaded, plan.setEmptyBallast('berth'), plan.clearCargo());
    expect(ballastTonnes(berth.tankFills!)).toBeLessThan(0.3 * ballastTonnes(s.tankFills!));
    expect(evaluate(berth).safety.checks.filter((c) => c.level !== 'pass' && c.group !== 'departure')).toEqual([]);
    const back = run(s, plan.undo());
    expect([back.containers, back.ballastFill, back.tankFills]).toEqual([loaded.containers, loaded.ballastFill, loaded.tankFills]);
  });
  const ports = ['danang', 'haiphong', 'hongkong'].map((port) => plan.dischargePort(port as 'danang'));
  it.each([0, 1] as const)('dỡ lần lượt từng cảng (tốc độ %i): chỉ bơm khi tàu đã hết hàng', (speed) => {
    let s = run(init(), plan.setCraneSpeed(speed), plan.applyScenario({ id: 'good', animate: false }));
    const { ballastFill } = s;
    for (const port of ports) {
      expect(s.ballastFill).toBe(ballastFill);
      s = run(s, port, plan.completeCrane());
    }
    expect(s.containers).toEqual([]);
    expect(evaluate(s).safety.level).toBe('pass');
  });
  it.each([1, 0.9, 0.67, 0.6, 0.4, 0.2, 0.05])('nằm cầu, còn %f lượng nhiên liệu và nước ngọt: tàu cân bằng, không chúi mũi quá mức', (left) => {
    const fills = Object.fromEntries(Object.entries(init().tankFills!).map(([id, fill]) => [id, fill * left]));
    const s = { ...init(), tankFills: fills };
    const { ops, safety } = evaluate(run(s, plan.setEmptyBallast('berth')));
    expect(safety.checks.filter((c) => c.level !== 'pass' && c.group !== 'departure')).toEqual([]);
    expect(ops.trimByStern).toBeLessThan(MAX_STERN_TRIM + 0.4);
    expect(ops.gm).toBeGreaterThan(1);
  });
  it.each([['đủ', init().tankFills!, 63], ['ít', CONSUMABLE_FILL, 67]] as const)(
    '%s nhiên liệu: bơm mức ít nhất mà vẫn đạt, cả ở nước ngọt; bớt thêm két nào cũng có cảnh báo', (_name, tankFills, percent) => {
      const s = run({ ...init(), tankFills }, plan.setEmptyBallast('sea'));
      expect(Math.round(s.ballastFill * 100)).toBe(percent);
      for (const density of [1, 1.025]) expect(evaluate({ ...s, density }).safety.level).toBe('pass');
      const filled = BALLAST_SEQUENCE.filter(([id]) => s.tankFills![id]);
      for (const group of filled) {
        const less = { ...s.tankFills, ...Object.fromEntries(group.map((id) => [id, 0])) };
        expect(evaluate({ ...s, tankFills: less }).safety.level, group.join()).not.toBe('pass');
      }
    });
  it('tàu trống mà đổi mức thì bơm luôn, hoàn tác được; còn hàng thì chỉ ghi nhớ', () => {
    const empty = run(init(), plan.setEmptyBallast('berth'));
    expect(empty.ballastFill).toBeLessThan(init().ballastFill);
    expect(run(empty, plan.undo()).tankFills).toEqual(init().tankFills);
    const loaded = run(init(), plan.setCraneSpeed(0), plan.applyScenario({ id: 'good', animate: false }));
    expect(run(loaded, plan.setEmptyBallast('berth'))).toMatchObject({ ballastFill: loaded.ballastFill, emptyBallast: 'berth' });
  });
  it.each(['fresh-water', 'voyage', 'practical-plan'])('bài %s: dỡ lần lượt từng cảng xong cũng bơm để tàu đạt mọi mục', (id) => {
    const lesson = run(init(), plan.setCraneSpeed(0), plan.applyLesson({ id, animate: false }));
    const s = run(lesson, ...ports);
    expect(s.containers).toEqual([]);
    expect(evaluate(s).safety.checks.filter((c) => c.level !== 'pass')).toEqual([]);
  });
  it.each([0, 5] as const)('bấm từng ô cho tới container cuối cùng (tốc độ %i) thì cũng bơm, hoàn tác rồi dỡ lại vẫn vậy', (speed) => {
    const all = run(init(), plan.setCraneSpeed(speed), plan.applyScenario({ id: 'deadweight', animate: false }));
    const loaded = { ...all, containers: all.containers.filter((c) => c.bay === 3 && c.zone === 'hold' && c.row === 4) };
    expect([loaded.ballastFill, loaded.containers.length > 1]).toEqual([0, true]);
    const click = plan.planClick({ bay: 3, row: 4 });
    const clicks = loaded.containers.map(() => click);
    const start = run(loaded, plan.setPlanMode('remove'));
    const almost = run(start, ...clicks.slice(1), plan.completeCrane());
    expect([almost.containers.length, almost.ballastFill]).toEqual([1, 0]);
    const empty = run(almost, click, plan.completeCrane());
    expect(empty.containers).toEqual([]);
    expect(evaluate(empty).safety.level).toBe('pass');
    expect(empty.log[0].label).toMatch(/bơm nước dằn$/);
    const back = run(empty, plan.undo());
    expect([back.containers.length, back.tankFills]).toEqual([1, loaded.tankFills]);
    expect(run(back, click, plan.completeCrane()).tankFills).toEqual(empty.tankFills);
    // Bấm liền một lượt, chưa đợi cẩu xong container trước.
    expect(run(start, ...clicks, plan.completeCrane())).toMatchObject({ containers: [], ballastFill: empty.ballastFill });
  });
});

describe('dữ liệu lưu trong trình duyệt', () => {
  const good = { name: 'A', containers: [box(1)], ballastFill: .5, density: 1.025 };
  it('chỉ nhận phương án đủ và đúng mọi trường', () => {
    expect(isPlanData(good)).toBe(true);
    for (const bad of [null, 5, [], {}, { ...good, density: 'x' }, { ...good, containers: [null] }, { ...good, tankFills: { a: null } },
      { ...good, containers: [box(1), box(1)] }, ...[{ bay: 99 }, { port: 'x' }, { weight: NaN }, { zone: 'x' }, { feet: 45 }, { shade: undefined }]
        .map((over) => ({ ...good, containers: [{ ...box(1), ...over }] }))]) expect(isPlanData(bad), JSON.stringify(bad)).toBe(false);
  });
  it.each([['[null]', 0, 1], ['hỏng', 0, 0], ['{"a":1}', 0, 0], [JSON.stringify([good, { name: 'B' }, 7]), 1, 2]])('danh sách %s vẫn mở được chương trình', async (text, saved, broken) => {
    vi.stubGlobal('localStorage', storage({ 'tinh-on-dinh-plans': text }));
    vi.resetModules();
    const plans = (await import('../../features/plans/plansSlice')).default(undefined, { type: 'init' });
    expect([plans.saved.length, plans.broken]).toEqual([saved, broken]);
  });
  it('tải lại trang: giữ hàng, nước dằn, tỷ trọng và tên kịch bản, kể cả hàng cẩu đang xếp dở', async () => {
    vi.stubGlobal('sessionStorage', storage());
    const session = await import('../../features/stowage/session');
    const s = run(init(), plan.applyScenario({ id: 'good', animate: true }), plan.setBallastFill(.4), plan.setBerthDepth(12));
    session.writeSession(s);
    const back = run(init(), plan.restoreSession(session.readSession()!));
    expect(back.containers).toHaveLength(s.lift!.total);
    expect([back.ballastFill, back.tankFills, back.density, back.berthDepth, back.scenarioId, back.compactPlan])
      .toEqual([.4, s.tankFills, s.density, 12, 'good', false]);
    session.discardSession();
    session.writeSession(s);
    expect(session.readSession()).toBeNull();
  });
  it('tải lại trang giữ mức nước dằn người dùng chọn; mức Nằm cầu do bản cũ tự đặt thì bỏ', async () => {
    vi.stubGlobal('sessionStorage', storage());
    const session = await import('../../features/stowage/session');
    session.writeSession(run(init(), plan.setEmptyBallast('berth')));
    expect(run(init(), plan.restoreSession(session.readSession()!)).emptyBallast).toBe('berth');
    const old = { containers: [], ballastFill: .5, density: 1.025, emptyBallast: 'berth' };
    sessionStorage.setItem('tinh-on-dinh-session', JSON.stringify(old));
    expect(run(init(), plan.restoreSession(session.readSession()!)).emptyBallast).toBe('sea');
  });
  it('phiên cũ bị hỏng thì bỏ qua', async () => {
    vi.stubGlobal('sessionStorage', storage({ 'tinh-on-dinh-session': '{"containers":[null]}' }));
    expect((await import('../../features/stowage/session')).readSession()).toBeNull();
  });
});

it('tàu ngập boong thì báo sẽ chìm; tàu bình thường không có mục này', () => {
  const heavy = buildScenario('good').containers.map((c) => ({ ...c, weight: 45 }));
  const sunk = check(heavy, 'sunk');
  expect(sunk?.level).toBe('fail');
  expect(sunk?.message).toMatch(/ngập boong/);
  expect(check(buildScenario('good').containers, 'sunk')).toBeUndefined();
});
