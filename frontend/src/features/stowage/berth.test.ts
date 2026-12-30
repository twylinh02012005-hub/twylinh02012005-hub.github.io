import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_GROSS, TARE } from '../../services/containerWeight';
import { isPlanData } from '../../services/planData';
import { HOME_PORT, loadedElsewhere } from '../../services/route';
import { workPlan } from '../../services/workPlan';
import { readSession, writeSession } from './session';
import reducer, { applyScenario, dischargePort, loadAt, loadPlan, restoreSession, runAutoStow, setCargoOptions, setCraneSpeed, setNewWeight, setSelectedPort, undo, type StowageState } from './stowageSlice';

const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);
const base = run(reducer(undefined, { type: '@@INIT' }), setCraneSpeed(0));
const at = (origin: string) => setCargoOptions({ origin });
const loadRows = (state: StowageState) => workPlan(state.containers, state.origin).filter((r) => r.id === 'hold' || r.id === 'deck').reduce((n, r) => n + r.count, 0);

describe('cảng tàu đang cập', () => {
  const two = run(base, at('Singapore'), loadAt({ bay: 3, row: 4, zone: 'hold' }), at('Cái Mép'), loadAt({ bay: 3, row: 5, zone: 'hold' }));

  it('container mới mang cảng đang cập; hàng của cảng trước giữ nguyên cảng xếp và không tính vào lượt xếp', () => {
    expect(two.containers.map((c) => c.origin)).toEqual(['Singapore', 'Cái Mép']);
    expect(loadRows(two)).toBe(1);
    expect(loadedElsewhere(two.containers, two.origin)).toEqual({ before: 1, after: 0 });
    expect(loadedElsewhere(two.containers, 'Port Klang')).toEqual({ before: 0, after: 2 });
  });
  it('đổi cảng không đụng tới hàng; hoàn tác lần xếp không đổi cảng đang cập', () => {
    const moved = run(two, at(HOME_PORT));
    expect(moved.containers).toBe(two.containers);
    const back = run(moved, undo());
    expect(back.containers.map((c) => c.origin)).toEqual(['Singapore']);
    expect(back.origin).toBe(HOME_PORT);
  });
  it('nạp kịch bản thì về Cát Lái; hoàn tác thì trả lại hàng và cảng cũ', () => {
    const loaded = run(two, applyScenario({ id: 'multiport', animate: false }));
    expect(loaded.origin).toBe(HOME_PORT);
    expect(loadedElsewhere(loaded.containers, loaded.origin).before).toBeGreaterThan(0);
    expect(loadRows(loaded) + loadedElsewhere(loaded.containers, loaded.origin).before).toBe(loaded.containers.length);
    expect(run(loaded, undo())).toMatchObject({ origin: 'Cái Mép', containers: two.containers });
  });
  it('xếp tự động ghi cảng đang cập nên bảng Trình tự tính đủ', () => {
    const stowed = run(base, at('Singapore'), runAutoStow());
    expect(stowed.containers.length).toBeGreaterThan(0);
    expect(loadRows(stowed)).toBe(stowed.containers.length);
  });
  it('lưu và mở lại giữ cảng đang cập; phương án cũ không ghi cảng thì là Cát Lái', () => {
    const { containers, ballastFill, tankFills, density } = two;
    const old = { containers, ballastFill, tankFills, density };
    expect(isPlanData(old)).toBe(true);
    expect(run(two, loadPlan(old)).origin).toBe(HOME_PORT);
    expect(run(base, loadPlan({ ...old, origin: 'Singapore' })).origin).toBe('Singapore');
    expect(run(base, loadPlan({ ...old, origin: 'Cảng lạ' })).origin).toBe(HOME_PORT);
    expect(isPlanData({ ...old, origin: 5 })).toBe(false);
  });
});

describe('phần đang làm dở', () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) } });
  });
  it('tải lại trang vẫn ở cảng đang cập', () => {
    writeSession(run(base, at('Singapore'), loadAt({ bay: 3, row: 4, zone: 'hold' })));
    const work = readSession()!;
    expect(run(base, restoreSession(work))).toMatchObject({ origin: 'Singapore', containers: [{ origin: 'Singapore' }] });
  });
});

describe('khối lượng và cảng dỡ của container mới', () => {
  it('trị luôn nằm trong dải của cỡ đang chọn, kể cả khi đổi cỡ', () => {
    const empty20 = run(base, setCargoOptions({ feet: 20 }), setNewWeight(0));
    expect(empty20.newWeight).toBe(TARE[20]);
    expect(run(empty20, setCargoOptions({ feet: 40 })).newWeight).toBe(TARE[40]);
    expect(run(base, setNewWeight(99)).newWeight).toBe(MAX_GROSS);
  });
  it('phương án cũ có container nhẹ hơn vỏ hoặc đi cảng khác vẫn mở và dỡ được', () => {
    const old = run(base, loadAt({ bay: 3, row: 4, zone: 'hold' })).containers.map((c) => ({ ...c, weight: 1, port: 'other' as const }));
    const plan = { containers: old, ballastFill: 0, density: 1.025 };
    expect(isPlanData(plan)).toBe(true);
    const opened = run(base, loadPlan(plan));
    expect(opened.containers).toEqual(old);
    expect(run(opened, dischargePort('other')).containers).toEqual([]);
  });
  it('không chọn được cảng ngoài tuyến', () => {
    expect(run(base, setSelectedPort('hongkong'), setSelectedPort('other')).selectedPort).toBe('auto');
  });
});
