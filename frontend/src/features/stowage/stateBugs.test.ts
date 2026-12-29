import { describe, expect, it } from 'vitest';
import windowsReducer, { closeAllWindows, closeWindow, dockWindow, openWindow, toggleMaximizeWindow, toggleWindow } from '../windows/windowsSlice';
import { impactOf } from '../../services/loadingDossier';
import { computeLoadingStability } from '../../services/loadingStability';
import { isPlanData } from '../../services/planData';
import type { CargoContainer } from '../../services/stowage';
import { ballastFills, ballastFraction } from '../../services/tanks';
import { table } from '../../services/__tests__/helpers';
import reducer, * as plan from './stowageSlice';
import type { StowageState } from './stowageSlice';

const init = () => reducer(undefined, { type: 'init' });
const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);
const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'hold', port: 'danang', feet: 40, weight: 20, shade: 0, ...over });
const open = (containers: CargoContainer[]) => run(init(), plan.loadPlan({ containers, density: 1.025 }));

describe('tham chiếu tới hàng đã rời tàu', () => {
  it('cẩu dỡ xong thì bỏ chọn container đó', () => {
    const s = run(open([box(1)]), plan.selectContainer(1), plan.dischargeContainer(1));
    expect(s.selectedId).toBe(1); // hàng còn trên tàu khi cẩu chưa nhấc
    expect(run(s, plan.landCargo()).selectedId).toBeNull();
    expect(run(s, plan.completeCrane()).selectedId).toBeNull();
  });
  it('dỡ container khác thì giữ lựa chọn', () => {
    const s = run(open([box(1), box(2, { row: 5 })]), plan.selectContainer(2), plan.dischargeContainer(1), plan.landCargo());
    expect(s.selectedId).toBe(2);
  });
  it('chọn container đang chờ cẩu xếp thì vẫn giữ', () => {
    const s = run(init(), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.loadAt({ bay: 3, row: 5, zone: 'hold' }), plan.landCargo());
    expect(s.selectedId).toBe(2);
  });
  it.each([['dỡ theo cảng', plan.dischargePort('danang')], ['dỡ toàn bộ', plan.clearCargo()]] as const)('%s thì hủy ô nguồn đang chọn để di chuyển', (_name, action) => {
    const s = run(open([box(1)]), plan.setPlanMode('move'), plan.planClick({ bay: 3, row: 4 }));
    expect(s.moveSource).toEqual({ bay: 3, row: 4 });
    expect(run(s, action).moveSource).toBeNull();
  });
});

describe('ảnh hưởng của một thao tác', () => {
  const deckY = () => 14;
  const impact = (s: StowageState) => {
    const tanks = s.tankFills ?? s.ballastFill;
    const ops = computeLoadingStability(table, s.containers, deckY, tanks, s.density)!;
    return impactOf(table, { ...s, tanks, ops, cargoKn: [] }, deckY)!;
  };
  const two = run(init(), plan.loadAt({ bay: 3, row: 4, zone: 'hold' }), plan.setNewWeight(20), plan.loadAt({ bay: 3, row: 5, zone: 'hold' }));

  it('xếp liên tiếp: thao tác sau chỉ tính container của nó', () => {
    const { loaded, discharged } = impact(run(two, plan.completeCrane()));
    expect([loaded.count, loaded.weight, discharged.count]).toEqual([1, 20, 0]);
  });
  it('hàng của thao tác trước còn chờ cẩu thì không bị coi là đã dỡ', () => {
    const { loaded, discharged } = impact(two);
    expect([loaded.count, discharged.count]).toEqual([0, 0]);
  });
});

it('bơm dằn tự động xong, chỉnh tiếp là một bước hoàn tác mới', () => {
  const s = run(open([box(1)]), plan.dischargePort('danang'), plan.setBallastFill(0.3), plan.completeCrane());
  const pumped = s.ballastFill;
  expect(pumped).not.toBeCloseTo(0.3, 2);
  const edited = run(s, plan.setBallastFill(0.9));
  expect(edited.history).toHaveLength(s.history.length + 1);
  const back = run(edited, plan.undo());
  expect([back.ballastFill, back.tankFills]).toEqual([pumped, s.tankFills]);
});

describe('giá trị nhập không hợp lệ', () => {
  const s = init();
  it.each([NaN, Infinity, -Infinity])('%f: giữ giá trị cũ', (bad) => {
    const next = run(s, plan.setNewWeight(bad), plan.setBallastFill(bad), plan.setDensity(bad), plan.setBerthDepth(bad), plan.setCargoSeed(bad));
    expect([next.newWeight, next.ballastFill, next.density, next.berthDepth, next.cargoSeed])
      .toEqual([s.newWeight, s.ballastFill, s.density, s.berthDepth, s.cargoSeed]);
    expect(next.history).toHaveLength(0);
  });
  it('số ngoài khoảng được đưa về giới hạn', () => {
    expect(run(s, plan.setNewWeight(-5)).newWeight).toBeGreaterThan(0);
    expect(run(s, plan.setNewWeight(500)).newWeight).toBeLessThan(40);
    expect(run(s, plan.setDensity(0)).density).toBeGreaterThan(0.9);
    expect(run(s, plan.setBallastFill(3)).ballastFill).toBe(1);
  });
});

describe('phương án lưu có dữ liệu hỏng', () => {
  const good = { containers: [box(1)], ballastFill: 0.5, density: 1.025 };
  it('không nhận mức két ngoài 0–1, két lạ, hàng trùng ô, tỷ trọng vô lý', () => {
    expect(isPlanData({ ...good, tankFills: ballastFills(0.5) })).toBe(true);
    for (const bad of [
      { tankFills: { db1: 1.5 } }, { tankFills: { db1: -0.1 } }, { tankFills: { khongco: 0.5 } },
      { ballastFill: 7 }, { density: 5 }, { containers: [box(1), box(2)] },
      { containers: [box(1, { feet: 20 }), box(2, { feet: 20, half: 'bow' })] },
    ]) expect(isPlanData({ ...good, ...bad }), JSON.stringify(bad)).toBe(false);
    expect(isPlanData({ ...good, containers: [box(1, { feet: 20, half: 'bow' }), box(2, { feet: 20, half: 'stern' })] })).toBe(true);
  });
  it('mức dằn chung lấy theo từng két khi hai số không khớp; két thiếu coi là rỗng', () => {
    const s = run(init(), plan.loadPlan({ containers: [], tankFills: { db1: 1 }, ballastFill: 0.9 }));
    expect(s.ballastFill).toBeCloseTo(ballastFraction({ db1: 1 }), 9);
    const next = run(s, plan.setBallastFill(0.95));
    expect(Object.values(next.tankFills!).every(Number.isFinite)).toBe(true);
    expect(ballastFraction(next.tankFills!)).toBeCloseTo(0.95, 9);
  });
});

describe('thông báo', () => {
  it('cảnh báo là một mục riêng, không lẫn trong câu chữ', () => {
    const cargo = [box(1), box(2, { zone: 'deck', row: 8, port: 'hongkong' })];
    const { notice } = run(open(cargo), plan.dischargePort('danang'));
    expect(notice?.warning).toMatch(/1 container của cảng khác/);
    expect(notice?.text).not.toMatch(/⚠|Cảnh báo/);
  });
  it('nhận cả chuỗi lẫn thông báo có cảnh báo', () => {
    expect(run(init(), plan.setNotice('xong')).notice).toEqual({ text: 'xong' });
    expect(run(init(), plan.setNotice({ text: 'xong', warning: 'coi chừng' })).notice).toEqual({ text: 'xong', warning: 'coi chừng' });
    expect(run(init(), plan.setNotice('xong'), plan.setNotice(null)).notice).toBeNull();
  });
});

describe('cửa sổ', () => {
  const start = () => windowsReducer(undefined, { type: 'init' });
  const steps = (...actions: Parameters<typeof windowsReducer>[1][]) => actions.reduce(windowsReducer, start());
  it.each([['closeWindow', closeWindow('about')], ['toggleWindow', toggleWindow('about')], ['closeAllWindows', closeAllWindows()]] as const)('đóng bằng %s rồi mở lại thì là cửa sổ nổi bình thường', (_name, close) => {
    for (const change of [dockWindow('about'), toggleMaximizeWindow('about')]) {
      const { open: isOpen, docked, maximized } = steps(openWindow('about'), change, close, openWindow('about')).entities.about;
      expect([isOpen, docked, maximized]).toEqual([true, false, false]);
    }
  });
});
