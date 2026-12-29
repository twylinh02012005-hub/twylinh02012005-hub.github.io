import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppStore } from '../app/store';
import { selectSafety } from '../features/dossier/assessment';
import { setDossier } from '../features/dossier/dossierSlice';
import { applyScenario, clearCargo, completeCrane, landCargo, pauseCrane, setCraneSpeed, setNewWeight } from '../features/stowage/stowageSlice';
import { calmView } from './useCalmStowage';

describe('bản chụp cho các bảng khi cẩu đang chạy', () => {
  let store: AppStore;
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    ({ store } = await import('../app/store'));
    store.dispatch(clearCargo());
    store.dispatch(setCraneSpeed(20));
    calmView(store);
    store.dispatch(applyScenario({ id: 'good', animate: true }));
  });
  afterEach(() => { vi.useRealTimers(); });

  const cargo = () => store.getState().stowage.containers;
  const shown = () => calmView(store).read();
  const land = (n: number) => { for (let i = 0; i < n; i += 1) store.dispatch(landCargo()); };
  /** Kết quả của danh sách `containers`, về sau khi cẩu đã làm thêm. */
  const answer = (containers = cargo()) => store.dispatch(setDossier({ containers }));

  it('hàng trên bảng là hàng đã dùng để tính, dù cẩu đã hạ thêm', () => {
    land(5);
    const solved = cargo();
    land(3);
    answer(solved);
    expect(cargo()).toHaveLength(8);
    expect(shown().stowage.containers).toBe(solved);
    expect(shown().stowage.lift?.done).toHaveLength(5);
    expect(shown().dossier.containers).toBe(solved);
  });

  it('số container trên bảng chỉ tăng, không lùi lại khi người dùng chỉnh mục khác', () => {
    const counts: number[] = [];
    calmView(store).subscribe(() => counts.push(shown().stowage.containers.length));
    for (let i = 0; i < 12; i += 1) {
      land(1);
      const solved = cargo();
      land(2);
      answer(solved);
      store.dispatch(setNewWeight(10 + i));
      expect(shown().stowage.newWeight).toBe(10 + i);
    }
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('bộ tính không trả lời thì sau một lúc vẫn hiện hàng mới', () => {
    land(4);
    answer();
    land(6);
    expect(shown().stowage.containers).toHaveLength(4);
    vi.advanceTimersByTime(2100);
    expect(shown().stowage.containers).toHaveLength(10);
  });

  it('tạm dừng hoặc xếp xong ngay thì hiện đúng hàng đang có', () => {
    land(4);
    answer();
    land(2);
    store.dispatch(pauseCrane());
    expect(shown().stowage.lift?.paused).toBe(true);
    expect(shown().stowage.containers).toBe(cargo());
    store.dispatch(completeCrane());
    expect(shown().stowage.lift).toBeNull();
    expect(shown().stowage.containers).toBe(cargo());
  });

  it('kết luận an toàn chỉ tính một lần cho mỗi kết quả', () => {
    const { dossier } = store.getState();
    const before = selectSafety.recomputations();
    const first = selectSafety(dossier, 9.8);
    expect(selectSafety({ ...dossier, impactLog: [] }, 9.8)).toBe(first);
    expect(selectSafety.recomputations() - before).toBeLessThanOrEqual(1);
  });
});
