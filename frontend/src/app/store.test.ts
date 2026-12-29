import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedPlan } from '../features/plans/plansSlice';

const KEY = 'tinh-on-dinh-plans';
const plan = (name: string): SavedPlan => ({ name, containers: [], ballastFill: 0.5, density: 1.025 });
let data: Record<string, string>;
let full: boolean;

async function load() {
  vi.resetModules();
  const { store } = await import('./store');
  const plans = await import('../features/plans/plansSlice');
  const ui = await import('../features/ui/uiSlice');
  const windows = await import('../features/windows/windowsSlice');
  const settings = await import('../features/settings/settingsSlice');
  return { store, plans, ui, windows, settings };
}

beforeEach(() => {
  data = {};
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => { if (full) throw new Error('QuotaExceededError'); data[key] = value; },
  });
});

describe('phương án đã lưu', () => {
  it('mở lại phương án cũ, ghi khi lưu và xóa, giữ tối đa 10', async () => {
    data[KEY] = JSON.stringify([plan('cũ')]);
    const { store, plans } = await load();
    expect(plans.selectSavedPlans(store.getState()).map((p) => p.name)).toEqual(['cũ']);
    for (let i = 0; i < 10; i += 1) store.dispatch(plans.savePlan(plan(`p${i}`)));
    await vi.waitFor(() => expect(JSON.parse(data[KEY])).toHaveLength(10));
    store.dispatch(plans.removePlan(0));
    await vi.waitFor(() => expect(JSON.parse(data[KEY])[0].name).toBe('p8'));
  });

  it('dữ liệu hỏng thì bắt đầu với danh sách trống', async () => {
    data[KEY] = '{hỏng';
    const { store, plans } = await load();
    expect(plans.selectSavedPlans(store.getState())).toEqual([]);
  });

  it('trình duyệt không cho ghi thì báo cho người dùng', async () => {
    full = true;
    const { store, plans } = await load();
    store.dispatch(plans.savePlan(plan('a')));
    await vi.waitFor(() => expect(store.getState().stowage.notice?.text).toContain('không cho lưu'));
  });
});

describe('khôi phục mặc định đám mây điểm', () => {
  it('trả về đúng giá trị lúc mở trang, giữ nguyên các cài đặt khác', async () => {
    const { store, settings } = await load();
    const opened = settings.selectSettings(store.getState());
    store.dispatch(settings.updateSettings({
      pointCount: 20_000, samplingSeed: 3, pointSize: 1, colorMode: 'uniform', showPoints: true, showPort: false,
      portAnimation: false, showWaterline: true, theme: 'dark', autoRotate: true,
    }));
    store.dispatch(settings.updateSettings(settings.pointCloudDefaults));
    expect(settings.selectSettings(store.getState())).toEqual({ ...opened, theme: 'dark', autoRotate: true });
  });
});

describe('cửa sổ đã ghim', () => {
  it('xếp theo lúc ghim, bấm vào không làm đổi chỗ', async () => {
    const { store, windows } = await load();
    const order = () => windows.selectDockedWindows(store.getState()).map((w) => w.id);
    for (const id of ['report', 'about', 'tankTable'] as const) {
      store.dispatch(windows.openWindow(id));
      store.dispatch(windows.dockWindow(id));
    }
    expect(order()).toEqual(['report', 'about', 'tankTable']);
    store.dispatch(windows.focusWindow('report'));
    store.dispatch(windows.openWindow('about'));
    store.dispatch(windows.dockWindow('report'));
    expect(order()).toEqual(['report', 'about', 'tankTable']);
    // Tách ra rồi ghim lại thì xuống cuối.
    store.dispatch(windows.undockWindow('report'));
    store.dispatch(windows.dockWindow('report'));
    expect(order()).toEqual(['about', 'tankTable', 'report']);
  });
});

describe('sơ đồ bay theo container đang chọn', () => {
  it('chỉ chuyển bay khi lựa chọn đổi, không phải mỗi lần bảng hiện lại', async () => {
    const { store, ui } = await load();
    const bay = () => ui.selectUi(store.getState()).dockBay;
    const follow = (next: { id: number; bay: number } | null) => store.dispatch(ui.followSelection(next));
    follow({ id: 7, bay: 3 });
    expect(bay()).toBe(3);
    // Người dùng xem bay khác, rồi phóng to và thu nhỏ khung 3D.
    store.dispatch(ui.updateUi({ dockBay: 5 }));
    follow({ id: 7, bay: 3 });
    expect(bay()).toBe(5);
    // Chọn container khác trong lúc bảng đang ẩn, hoặc container đang chọn chuyển sang bay khác.
    follow({ id: 8, bay: 3 });
    expect(bay()).toBe(3);
    follow({ id: 8, bay: 1 });
    expect(bay()).toBe(1);
    // Bỏ chọn thì đứng yên, chọn lại đúng container đó thì chuyển tới.
    store.dispatch(ui.updateUi({ dockBay: 6 }));
    follow(null);
    expect(bay()).toBe(6);
    follow({ id: 8, bay: 1 });
    expect(bay()).toBe(1);
  });
});

describe('khung 3D bị che', () => {
  it('chỉ khi có cửa sổ hoặc bảng dưới phủ kín màn hình', async () => {
    const { store, ui, windows } = await load();
    const covered = () => windows.selectScreenCovered(store.getState());
    store.dispatch(windows.openWindow('about'));
    expect(covered()).toBe(false);
    store.dispatch(windows.toggleMaximizeWindow('about'));
    expect(covered()).toBe(true);
    store.dispatch(ui.updateUi({ viewerMaximized: true }));
    expect(covered()).toBe(false);
    store.dispatch(ui.updateUi({ viewerMaximized: false }));
    store.dispatch(windows.closeWindow('about'));
    store.dispatch(ui.updateUi({ dockFull: true }));
    expect(covered()).toBe(true);
  });
});
