import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import type { RootState } from '../app/store';
import settingsReducer, { pointCloudDefaults, resetSettings, updateSettings } from './settings/settingsSlice';
import uiReducer, { followSelection, toggleFold, updateUi } from './ui/uiSlice';
import windowsReducer, {
  closeWindow, dockWindow, focusWindow, moveWindow, openWindow, openWindowBeside, selectDockedWindows, selectFloatingWindows,
  selectOpenWindows, selectScreenCovered, toggleMaximizeWindow, toggleWindow, undockWindow,
} from './windows/windowsSlice';

const chain = <S, A>(reducer: (s: S | undefined, a: A | { type: string }) => S) => (...actions: A[]): S =>
  actions.reduce<S>((s, a) => reducer(s, a), reducer(undefined, { type: 'init' }));
type AnyAction = { type: string };
const ui = chain<ReturnType<typeof uiReducer>, AnyAction>(uiReducer);
const windows = chain<ReturnType<typeof windowsReducer>, AnyAction>(windowsReducer);
const settings = chain<ReturnType<typeof settingsReducer>, AnyAction>(settingsReducer);
const root = (w: AnyAction[], u: AnyAction[] = []) => ({ windows: windows(...w, ...u), ui: ui(...u) }) as RootState;
const ids = (list: { id: string }[]) => list.map((w) => w.id);

describe('giao diện', () => {
  it('sơ đồ bay chuyển theo container vừa chọn, rồi để người dùng tự xem bay khác', () => {
    const picked = { id: 7, bay: 2 };
    expect(ui(followSelection(picked)).dockBay).toBe(2);
    expect(ui(followSelection(picked), updateUi({ dockBay: 5 }), followSelection({ ...picked })).dockBay).toBe(5);
  });
  it('container đang chọn đổi bay, hoặc bỏ chọn rồi chọn lại, thì chuyển theo', () => {
    expect(ui(followSelection({ id: 7, bay: 2 }), followSelection({ id: 7, bay: 4 })).dockBay).toBe(4);
    const again = ui(followSelection({ id: 7, bay: 2 }), updateUi({ dockBay: 5 }), followSelection(null));
    expect([again.dockBay, uiReducer(again, followSelection({ id: 7, bay: 2 })).dockBay]).toEqual([5, 2]);
  });
  it('gập và mở từng thẻ, thẻ khác không đổi', () => {
    expect(ui(toggleFold('A'), toggleFold('B'), toggleFold('A')).folded).toEqual({ A: false, B: true });
  });
});

describe('cửa sổ', () => {
  it('cửa sổ vừa mở hoặc vừa bấm nằm trên cùng', () => {
    expect(ids(selectOpenWindows(root([openWindow('about'), openWindow('model'), focusWindow('about')])))).toEqual(['model', 'about']);
  });
  it('bấm vào cửa sổ đã ghim không làm đổi thứ tự trong bảng phải', () => {
    const state = root([openWindow('about'), openWindow('model'), dockWindow('about'), dockWindow('model'), focusWindow('about'), dockWindow('about')]);
    expect(ids(selectDockedWindows(state))).toEqual(['about', 'model']);
    expect(selectFloatingWindows(state)).toEqual([]);
  });
  it('bỏ ghim thì về cửa sổ nổi; ghim thì hết phóng to', () => {
    const about = (...a: AnyAction[]) => windows(openWindow('about'), ...a).entities.about;
    expect(about(dockWindow('about'), undockWindow('about')).docked).toBe(false);
    expect(about(toggleMaximizeWindow('about'), dockWindow('about')).maximized).toBe(false);
  });
  it('cửa sổ đang đóng thì ghim, phóng to, đưa lên trước đều không có tác dụng', () => {
    const start = windows();
    for (const action of [dockWindow('about'), undockWindow('about'), toggleMaximizeWindow('about'), focusWindow('about')]) expect(windows(action)).toEqual(start);
  });
  it('kéo cửa sổ không ra khỏi mép trên và mép trái', () => {
    const { x, y } = windows(moveWindow({ id: 'about', x: -50, y: 300 })).entities.about;
    expect([x, y]).toEqual([8, 300]);
  });
  it('khung 3D phóng to: cửa sổ cũ ẩn đi, cửa sổ mở sau đó vẫn hiện, thu nhỏ thì hiện lại đủ', () => {
    const store = configureStore({ reducer: { windows: windowsReducer, ui: uiReducer } });
    const shown = () => [...selectFloatingWindows(store.getState() as RootState), ...selectDockedWindows(store.getState() as RootState)].map((w) => w.id);
    store.dispatch(openWindow('about'));
    store.dispatch(updateUi({ viewerMaximized: true }));
    expect(shown()).toEqual([]);
    store.dispatch(openWindowBeside('stowagePlan'));
    store.dispatch(toggleWindow('dossierHub'));
    expect(shown()).toEqual(['dossierHub', 'stowagePlan']);
    // Bấm nút của cửa sổ đang ẩn thì đưa ra chứ không đóng.
    store.dispatch(toggleWindow('about'));
    expect(shown()).toContain('about');
    store.dispatch(updateUi({ viewerMaximized: false }));
    expect(shown().sort()).toEqual(['about', 'dossierHub', 'stowagePlan']);
  });
  it('khung 3D chỉ bị che khi có bảng phóng to và chính nó không phóng to', () => {
    const big = [openWindow('about'), toggleMaximizeWindow('about')];
    expect([
      selectScreenCovered(root([openWindow('about')])), selectScreenCovered(root(big)), selectScreenCovered(root([...big, closeWindow('about')])),
      selectScreenCovered(root([], [updateUi({ dockFull: true })])), selectScreenCovered(root(big, [updateUi({ viewerMaximized: true })])),
    ]).toEqual([false, true, false, true, false]);
  });
});

it('cài đặt: đổi một mục giữ các mục khác, khôi phục về đúng lúc mở trang', () => {
  const start = settings();
  expect(settings(updateSettings({ theme: 'dark' }))).toEqual({ ...start, theme: 'dark' });
  expect(settings(updateSettings({ theme: 'dark', kg: 9 }), resetSettings())).toEqual(start);
  expect(start).toMatchObject(pointCloudDefaults);
});
