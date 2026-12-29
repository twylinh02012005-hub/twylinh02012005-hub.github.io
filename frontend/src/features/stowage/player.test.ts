import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateBayPlan } from '../../services/bayValidation';
import type { CargoContainer } from '../../services/stowage';
import { readSession, writeSession } from './session';
import reducer, * as plan from './stowageSlice';
import type { StowageState } from './stowageSlice';

const init = () => reducer(undefined, { type: 'init' });
const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);
const ids = (cargo: readonly CargoContainer[]) => cargo.map((c) => c.id).sort((a, b) => a - b);
const load = (s: StowageState) => ({ cargo: ids(s.containers), ballast: s.ballastFill, tanks: s.tankFills, density: s.density });
const loading = () => run(init(), plan.setCraneSpeed(10), plan.applyScenario({ id: 'good', animate: true }));
const discharging = () => run(init(), plan.setCraneSpeed(10), plan.applyScenario({ id: 'good', animate: false }), plan.dischargePort('danang'));
/** Tàu chỉ có hàng một cảng: dỡ xong thì hết hàng và tự bơm nước dằn. */
const lastPort = () => run(init(), plan.setCraneSpeed(10), plan.applyScenario({ id: 'good', animate: false }),
  plan.dischargePort('danang'), plan.completeCrane(), plan.dischargePort('haiphong'), plan.completeCrane(), plan.dischargePort('hongkong'));

describe.each([['xếp', loading], ['dỡ', discharging]] as const)('tua lượt %s', (_name, start) => {
  it('ở vị trí nào hàng cũng đủ chỗ đỡ, không mất và không trùng container', () => {
    let s = run(start(), ...Array.from({ length: 40 }, () => plan.landCargo()));
    const { total, kind } = s.lift!;
    const all = ids([...s.containers, ...(kind === 'load' ? s.lift!.queue : s.lift!.done)]);
    for (let n = total - 1; n >= 0; n -= 37) {
      s = run(s, plan.seekCrane(n));
      expect(s.lift!.done).toHaveLength(n);
      expect(ids([...s.containers, ...(kind === 'load' ? s.lift!.queue : s.lift!.done)])).toEqual(all);
      expect(validateBayPlan(s.containers)).toEqual([]);
    }
  });
  it('tua đi rồi về đúng chỗ cũ thì tải không đổi, nhật ký và hoàn tác không thêm dòng nào', () => {
    const s = run(start(), plan.landNext(25));
    const back = run(s, plan.seekCrane(3), plan.seekCrane(200), plan.seekCrane(25));
    expect(load(back)).toEqual(load(s));
    expect([back.log, back.history, back.opCounter, back.lastOp]).toEqual([s.log, s.history, s.opCounter, s.lastOp]);
  });
  it('xong rồi vẫn tua lại được; về cuối thì đúng như lúc vừa xong', () => {
    const done = run(start(), plan.completeCrane());
    expect(done.lift).toBeNull();
    const again = run(done, plan.seekCrane(0));
    expect([again.lift!.paused, again.lift!.viewing, again.lift!.done.length]).toEqual([true, true, 0]);
    expect(load(run(again, plan.completeCrane()))).toEqual(load(done));
    expect(load(run(again, plan.seekCrane(1e9)))).toEqual(load(done));
    expect(load(run(again, plan.pauseCrane(), plan.landNext(1e9)))).toEqual(load(done));
  });
  it('số ngoài khoảng được đưa về hai đầu, số hỏng thì bỏ qua', () => {
    const s = run(start(), plan.landNext(10));
    expect(run(s, plan.seekCrane(-5)).lift!.done).toHaveLength(0);
    expect(run(s, plan.seekCrane(4.4)).lift!.done).toHaveLength(4);
    expect(run(s, plan.seekCrane(1e9)).lift).toBeNull();
    for (const bad of [NaN, Infinity]) expect(run(s, plan.seekCrane(bad))).toEqual(s);
  });
  it('mỗi lần tua đổi số phiên, để cẩu buông việc đang làm', () => {
    const s = run(start(), plan.landNext(10), plan.seekCrane(5));
    expect(run(s, plan.seekCrane(4)).lift!.epoch).toBeGreaterThan(s.lift!.epoch);
  });
  it('hoàn tác trong lúc tua là hoàn tác cả lượt', () => {
    const s = run(start(), plan.completeCrane());
    expect(load(run(s, plan.seekCrane(20), plan.undo()))).toEqual(load(run(s, plan.undo())));
  });
});

describe('dỡ hết hàng có bơm nước dằn', () => {
  it('tua về giữa lượt thì két trở lại như trước khi bơm, về cuối thì bơm lại', () => {
    const before = lastPort();
    const done = run(before, plan.completeCrane());
    expect(done.containers).toEqual([]);
    expect(done.tankFills).not.toEqual(before.tankFills);
    const mid = run(done, plan.seekCrane(5));
    expect([mid.tankFills, mid.ballastFill]).toEqual([before.tankFills, before.ballastFill]);
    expect(load(run(mid, plan.completeCrane()))).toEqual(load(done));
  });
  it('đã chỉnh nước dằn sau khi bơm thì cất lượt cũ, để tua không làm mất lần chỉnh', () => {
    const s = run(lastPort(), plan.completeCrane(), plan.setBallastFill(0.3));
    expect(s.lastRun).toBeNull();
    expect(run(s, plan.seekCrane(0)).ballastFill).toBeCloseTo(0.3);
  });
});

describe('khóa thao tác khi đang tua', () => {
  const viewing = run(loading(), plan.completeCrane(), plan.seekCrane(100));
  it('không xếp, dỡ, chuyển hay đổi nắp hầm; có báo lý do', () => {
    const onboard = viewing.containers[0].id;
    for (const action of [
      plan.loadAt({ bay: 0, row: 4, zone: 'hold' }), plan.dischargeContainer(onboard), plan.dischargePort('danang'),
      plan.moveContainer({ id: onboard, bay: 0, row: 4 }), plan.setHatchOpen(false),
    ]) expect({ ...run(viewing, action), notice: null }).toEqual({ ...viewing, notice: null });
    expect(run(viewing, plan.loadAt({ bay: 0, row: 4, zone: 'hold' })).notice?.text).toMatch(/Đang xem lại/);
  });
  it('chạy tiếp thì hết khóa', () => expect(run(viewing, plan.pauseCrane()).lift).toMatchObject({ viewing: false, paused: false }));
  it('thao tác thay cả lô hàng tính từ kết quả của lượt, không tính từ chỗ đang xem', () => {
    const end = run(viewing, plan.completeCrane());
    for (const action of [plan.clearCargo(), plan.applyScenario({ id: 'partial', animate: false }), plan.resetStow()]) {
      const [mid, direct] = [run(viewing, action), run(end, action)];
      expect(load(mid)).toEqual(load(direct));
      expect(mid.log[0].label).toBe(direct.log[0].label);
      expect(load(run(mid, plan.undo()))).toEqual(load(end));
    }
  });
});

describe('lượt vừa xong được giữ tới khi hàng đổi', () => {
  const done = run(loading(), plan.completeCrane());
  it('thao tác mới, hoàn tác hoặc đóng thanh thì cất đi', () => {
    for (const action of [plan.dischargePort('danang'), plan.clearCargo(), plan.undo(), plan.closeRun()]) expect(run(done, action).lastRun).toBeNull();
    expect(run(done, plan.setBallastFill(0.4), plan.undo()).lastRun).not.toBeNull();
  });
  it('làm xong ngay vì chọn Tức thời từ đầu thì không có gì để tua', () => {
    const s = run(init(), plan.setCraneSpeed(0), plan.applyScenario({ id: 'good', animate: true }), plan.dischargePort('danang'));
    expect([s.lift, s.lastRun]).toEqual([null, null]);
  });
  it('kết thúc bằng Tức thời rồi chạy lại thì có tốc độ để xem', () => {
    const s = run(loading(), plan.setCraneSpeed(0), plan.seekCrane(0), plan.pauseCrane());
    expect([s.speed, s.lift!.paused]).toEqual([10, false]);
  });
});

describe('tải lại trang khi đang tua', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it.each([['xếp', loading], ['dỡ hết', lastPort]] as const)('%s: giữ kết quả cả lượt, không giữ chỗ đang xem', (_name, start) => {
    const data: Record<string, string> = {};
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } });
    const done = run(start(), plan.completeCrane());
    writeSession(run(done, plan.seekCrane(7)));
    const back = run(init(), plan.restoreSession(readSession()!));
    expect(ids(back.containers)).toEqual(ids(done.containers));
    expect(back.tankFills).toEqual(done.tankFills);
    expect(back.ballastFill).toBeCloseTo(done.ballastFill, 9);
  });
});
