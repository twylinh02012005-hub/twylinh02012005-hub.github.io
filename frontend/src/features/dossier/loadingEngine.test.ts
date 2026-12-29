import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFeederHull } from '../../services/containerShip';
import { sampleSurfacePoints } from '../../services/pointCloud';
import { store } from '../../app/store';
import {
  applyScenario, clearCargo, dischargePort, landCargo, landNext, loadAt, seekCrane, setBallastFill, setBerthDepth, setCraneSpeed, setDensity, undo,
} from '../stowage/stowageSlice';
import { clearImpactLog } from './dossierSlice';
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

  describe('nhật ký', () => {
    const settle = () => vi.advanceTimersByTime(1);
    const log = () => dossier().impactLog;
    /** Dòng mới ở đầu: mỗi dòng phải bắt đầu đúng ở chỗ dòng trước đó kết thúc. */
    const expectChained = () => log().slice(0, -1).forEach((entry, i) => expect(entry.before).toEqual(log()[i + 1].after));
    beforeEach(() => {
      store.dispatch(clearCargo());
      settle();
      store.dispatch(clearImpactLog());
    });

    it('nạp, chỉnh nước dằn, đổi tỷ trọng, dỡ hết, hoàn tác: mỗi việc một dòng, số liệu nối tiếp nhau', () => {
      store.dispatch(applyScenario({ id: 'good', animate: false }));
      settle();
      for (const fill of [0.4, 0.45, 0.5]) { store.dispatch(setBallastFill(fill)); settle(); }
      store.dispatch(setDensity(1));
      settle();
      store.dispatch(clearCargo());
      settle();
      store.dispatch(undo());
      settle();
      expect(log().map((entry) => entry.label)).toEqual([
        expect.stringMatching(/^Hoàn tác: Dỡ toàn bộ 706 container/),
        expect.stringMatching(/^Dỡ toàn bộ 706 container, bơm nước dằn 50% → \d+%$/),
        'Đổi tỷ trọng nước 1,025 → 1,000 t/m³',
        expect.stringMatching(/^Chỉnh nước dằn 32% → 50%$/),
        expect.stringMatching(/^Nạp ".*": 706 container$/),
      ]);
      expectChained();
      expect(log()[0].after).toEqual(log()[1].before);
      expect(log()[0].after.displacement).toBeCloseTo(dossier().ops!.displacement);
    });

    it('cẩu đang xếp: ghi ngay kết quả khi xong; bị cắt ngang thì ghi đúng số hàng đã xếp', () => {
      store.dispatch(applyScenario({ id: 'good', animate: true }));
      settle();
      const { displacement } = log()[0].after;
      expect(displacement).toBeCloseTo(dossier().planned!.ops.displacement);
      for (let i = 0; i < 100; i += 1) store.dispatch(landCargo());
      vi.advanceTimersByTime(1500);
      expect(log()[0].after.displacement).toBe(displacement);
      const partial = dossier().ops!.displacement;
      store.dispatch(clearCargo());
      settle();
      expect(log()[1].label).toMatch(/\(dừng ở 100\/706\)$/);
      expect(log()[1].after.displacement).toBeCloseTo(partial);
      expectChained();
    });

    it('bấm xếp liên tiếp khi cẩu chưa xong: mỗi dòng chỉ tính container của nó', () => {
      for (const row of [3, 4, 5]) store.dispatch(loadAt({ bay: 3, row, zone: 'hold' }));
      settle();
      expect(log()).toHaveLength(3);
      const weight = store.getState().stowage.newWeight;
      for (const { before, after } of log()) expect(after.displacement - before.displacement).toBeCloseTo(weight);
      expectChained();
      while (store.getState().stowage.lift) store.dispatch(landCargo());
      settle();
      expect(log()).toHaveLength(3);
      expect(log()[0].after.displacement).toBeCloseTo(dossier().ops!.displacement);
    });

    it('dỡ tại từng cảng tới khi hết hàng thì dòng cuối tính cả nước dằn vừa bơm', () => {
      store.dispatch(applyScenario({ id: 'good', animate: false }));
      for (const port of ['danang', 'haiphong', 'hongkong'] as const) {
        store.dispatch(dischargePort(port));
        settle();
        const { after } = log()[0];
        while (store.getState().stowage.lift) store.dispatch(landCargo());
        settle();
        expect(log()[0].after).toEqual(after);
        expect(after.displacement).toBeCloseTo(dossier().ops!.displacement);
      }
      expect(store.getState().stowage.containers).toEqual([]);
      expect(log()).toHaveLength(4);
      expectChained();
    });

    it('xóa nhật ký rồi tính lại thì dòng cũ không hiện lại', () => {
      store.dispatch(applyScenario({ id: 'good', animate: true }));
      settle();
      store.dispatch(clearImpactLog());
      while (store.getState().stowage.lift) store.dispatch(landCargo());
      settle();
      expect(log()).toEqual([]);
    });
  });

  describe('thanh xem lại', () => {
    const { dispatch } = store;
    const start = (id: 'good' | 'topheavy' = 'good') => {
      dispatch(clearCargo());
      dispatch(applyScenario({ id, animate: true }));
      vi.advanceTimersByTime(200);
    };
    /** Khoảng cách dài nhất (ms) giữa hai lần ghi kết quả khi hàng đổi liên tục. */
    const pace = (step: () => void, ms = 3000) => {
      writes = 0;
      for (let t = 0; t < ms; t += 25) { step(); vi.advanceTimersByTime(25); }
      return ms / writes;
    };
    afterEach(() => { dispatch(clearCargo()); vi.advanceTimersByTime(200); });

    it('chạy 20× hoặc đang kéo thì tính dày hơn, nhưng không tính mỗi khung hình', () => {
      start();
      expect(pace(() => dispatch(landNext(1)))).toBeGreaterThan(800);
      dispatch(setCraneSpeed(20));
      const grouped = pace(() => dispatch(landNext(1)));
      let n = 100;
      const dragging = pace(() => dispatch(seekCrane(n += 3)));
      expect(grouped).toBeGreaterThan(400);
      expect(grouped).toBeLessThan(620);
      expect(dragging).toBeGreaterThan(130);
      expect(dragging).toBeLessThan(220);
    });

    it('thả tay thì số liệu khớp với hàng đang xem', () => {
      start();
      for (const n of [400, 30, 222]) dispatch(seekCrane(n));
      vi.advanceTimersByTime(200);
      expect(dossier().containers).toBe(store.getState().stowage.containers);
      expect(dossier().containers).toHaveLength(222);
      expect(dossier().ops!.gm).toBeCloseTo(dossier().track!.points.reduce((a, b) => (Math.abs(b.at - 222) < Math.abs(a.at - 222) ? b : a)).gm, 1);
    });

    it('GM dọc theo lượt: đầu và cuối khớp với số trên bảng, chỗ thấp nhất đúng là thấp nhất', () => {
      start('topheavy');
      const { track } = dossier();
      const total = store.getState().stowage.lift!.total;
      expect([track!.points[0].at, track!.points.at(-1)!.at]).toEqual([0, total]);
      expect(track!.points.at(-1)!.gm).toBeCloseTo(dossier().planned!.ops.gm, 9);
      expect(track!.lowest.gm).toBeLessThan(0);
      dispatch(seekCrane(track!.lowest.at));
      vi.advanceTimersByTime(200);
      expect(dossier().ops!.gm).toBeCloseTo(track!.lowest.gm, 9);
    });

    it('tua không tính lại đường GM, đổi nước dằn thì tính lại, đóng thanh thì bỏ', () => {
      start();
      const { track } = dossier();
      dispatch(seekCrane(50));
      dispatch(seekCrane(300));
      vi.advanceTimersByTime(300);
      expect(dossier().track).toBe(track);
      dispatch(setBallastFill(0.6));
      vi.advanceTimersByTime(300);
      expect(dossier().track!.points[0].gm).not.toBeCloseTo(track!.points[0].gm, 6);
      dispatch(clearCargo());
      vi.advanceTimersByTime(300);
      expect(dossier().track).toBeNull();
    });

    it('tua không ghi thêm hay sửa dòng nhật ký nào', () => {
      start();
      const log = dossier().impactLog;
      for (const n of [10, 500, 0]) { dispatch(seekCrane(n)); vi.advanceTimersByTime(200); }
      expect(dossier().impactLog).toEqual(log);
    });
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
