import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFeederHull } from '../../services/containerShip';
import { sampleSurfacePoints } from '../../services/pointCloud';
import { store } from '../../app/store';
import { applyScenario, clearCargo, landCargo, setBerthDepth, setCraneSpeed, setDensity } from '../stowage/stowageSlice';
import { closeWindow, openWindow } from '../windows/windowsSlice';
import { startLoadingEngine } from './loadingEngine';

// Node không có Worker nên KN được tính ngay, kết quả giống hệt.
const hull = buildFeederHull();
const positions = sampleSurfacePoints(hull.geometry, 20_000, { seed: 7, triangleFilter: (_y, _n, part) => part === 1 });
const model = { cloud: { positions }, hullGeometry: hull.geometry, deckYAt: hull.deckYAt };
const dossier = () => store.getState().dossier;
let stop: () => void;
let writes: number;
let unsubscribe: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  store.dispatch(setCraneSpeed(1));
  stop = startLoadingEngine(store, model);
  writes = 0;
  let last = dossier();
  unsubscribe = store.subscribe(() => { if (dossier() !== last) { last = dossier(); writes += 1; } });
});
afterEach(() => { unsubscribe(); stop(); vi.useRealTimers(); });

describe('bộ tính trạng thái tải', () => {
  it('có kết quả ngay khi khởi động', () => {
    expect(dossier().ops!.gm).toBeGreaterThan(0);
    expect(dossier().containers).toBe(store.getState().stowage.containers);
  });

  it('một thao tác chỉ ghi kết quả một lần, kèm nhật ký', () => {
    store.dispatch(applyScenario({ id: 'good', animate: false }));
    vi.advanceTimersByTime(50);
    expect(writes).toBe(1);
    expect(dossier().containers).toBe(store.getState().stowage.containers);
    expect(dossier().impactLog[0].opId).toBe(store.getState().stowage.lastOp!.id);
    expect(dossier().impactLog[0].after.displacement).toBeGreaterThan(dossier().impactLog[0].before.displacement);
  });

  it('đổi độ sâu cầu bến chỉ cập nhật khoảng nước dưới ki', () => {
    const { ops, clearance } = dossier();
    const depth = store.getState().stowage.berthDepth;
    store.dispatch(setBerthDepth(depth + 1));
    vi.advanceTimersByTime(50);
    expect(dossier().ops).toBe(ops);
    expect(dossier().clearance! - clearance!).toBeCloseTo(1);
    store.dispatch(setBerthDepth(depth));
  });

  it('cẩu làm cả loạt: tính theo nhịp, báo trước phương án, xong thì tính đủ hàng', () => {
    store.dispatch(clearCargo());
    store.dispatch(applyScenario({ id: 'good', animate: true }));
    vi.advanceTimersByTime(1);
    const total = store.getState().stowage.lift!.total;
    expect(dossier().planned!.containers.length).toBeGreaterThanOrEqual(total);
    writes = 0;
    for (let i = 0; i < 100; i += 1) { store.dispatch(landCargo()); vi.advanceTimersByTime(30); }
    expect(writes).toBeGreaterThanOrEqual(2);
    expect(writes).toBeLessThanOrEqual(4);
    while (store.getState().stowage.lift) store.dispatch(landCargo());
    vi.advanceTimersByTime(1);
    expect(dossier().containers).toBe(store.getState().stowage.containers);
    expect(dossier().planned).toBeNull();
  });

  it('bảng KN chỉ có khi cửa sổ mở và theo đúng tỷ trọng', () => {
    expect(dossier().knRows).toHaveLength(0);
    store.dispatch(openWindow('knTable'));
    vi.advanceTimersByTime(1);
    const rows = dossier().knRows;
    expect(rows.length).toBeGreaterThan(0);
    store.dispatch(setDensity(1));
    vi.advanceTimersByTime(1);
    expect(dossier().knRows).toHaveLength(rows.length);
    expect(dossier().knRows).not.toEqual(rows);
    store.dispatch(closeWindow('knTable'));
    vi.advanceTimersByTime(1);
    expect(dossier().knRows).toHaveLength(0);
  });
});
