import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { windowCatalog, windowIds, type WindowId } from './windowCatalog';

export interface WindowInstance {
  id: WindowId;
  open: boolean;
  /** Đã ghim vào panel phải (DockPanel) thay vì cửa sổ nổi. */
  docked: boolean;
  /** Mốc zCounter lúc ghim, giữ thứ tự trong DockPanel cố định khi `z` đổi vì người dùng bấm vào. */
  dockedAt: number;
  /** Phóng to toàn viewport. */
  maximized: boolean;
  x: number;
  y: number;
  z: number;
}

export interface WindowsState {
  entities: Record<WindowId, WindowInstance>;
  zCounter: number;
}

const initialEntities = windowIds.reduce(
  (acc, id, index) => {
    const descriptor = windowCatalog[id];
    acc[id] = { id, open: false, docked: false, dockedAt: 0, maximized: false, x: descriptor.x, y: descriptor.y, z: index + 1 };
    return acc;
  },
  {} as Record<WindowId, WindowInstance>,
);

const initialState: WindowsState = {
  entities: initialEntities,
  zCounter: windowIds.length,
};

const windowsSlice = createSlice({
  name: 'windows',
  initialState,
  reducers: {
    openWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      window.open = true;
      state.zCounter += 1;
      window.z = state.zCounter;
    },
    closeWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      window.open = false;
      window.docked = false;
      window.maximized = false;
    },
    dockWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      if (!window.open) return;
      state.zCounter += 1;
      window.z = state.zCounter;
      if (!window.docked) window.dockedAt = state.zCounter;
      window.docked = true;
      window.maximized = false;
    },
    undockWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      if (!window.open) return;
      window.docked = false;
      state.zCounter += 1;
      window.z = state.zCounter;
    },
    toggleWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      if (window.open) {
        window.open = false;
      } else {
        window.open = true;
        state.zCounter += 1;
        window.z = state.zCounter;
      }
    },
    toggleMaximizeWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      if (!window.open) return;
      window.maximized = !window.maximized;
      state.zCounter += 1;
      window.z = state.zCounter;
    },
    focusWindow(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      if (!window.open) return;
      state.zCounter += 1;
      window.z = state.zCounter;
    },
    moveWindow(state, action: PayloadAction<{ id: WindowId; x: number; y: number }>) {
      const window = state.entities[action.payload.id];
      window.x = Math.max(action.payload.x, 8);
      window.y = Math.max(action.payload.y, 8);
    },
    closeAllWindows(state) {
      for (const id of windowIds) {
        state.entities[id].open = false;
        state.entities[id].docked = false;
        state.entities[id].maximized = false;
      }
    },
  },
});

export const {
  openWindow,
  closeWindow,
  dockWindow,
  undockWindow,
  toggleWindow,
  toggleMaximizeWindow,
  focusWindow,
  moveWindow,
  closeAllWindows,
} = windowsSlice.actions;

export const selectWindows = (state: RootState): WindowsState => state.windows;
export const selectOpenWindows = createSelector(
  [(state: RootState) => state.windows.entities],
  (entities): WindowInstance[] =>
    Object.values(entities)
      .filter((window) => window.open)
      .sort((a, b) => a.z - b.z),
);
/** Cả màn hình đang bị một cửa sổ hoặc bảng dưới phóng to che kín, nên khung 3D phía sau không cần vẽ. */
export const selectScreenCovered = createSelector(
  [(state: RootState) => state.windows.entities, (state: RootState) => state.ui.dockFull, (state: RootState) => state.ui.viewerMaximized],
  (entities, dockFull, viewerMaximized): boolean =>
    // Khi khung 3D phóng to, cửa sổ nổi và bảng dưới đều không hiển thị.
    !viewerMaximized && (dockFull || Object.values(entities).some((window) => window.open && window.maximized)),
);
/** Cửa sổ nổi (chưa dock) để WindowLayer render. */
export const selectFloatingWindows = createSelector(
  [(state: RootState) => state.windows.entities],
  (entities): WindowInstance[] =>
    Object.values(entities)
      .filter((window) => window.open && !window.docked)
      .sort((a, b) => a.z - b.z),
);
/**
 * Cửa sổ đã ghim vào panel phải để DockPanel render, xếp theo lúc ghim.
 * Không xếp theo `z`: nhấn chuột làm `z` tăng, cửa sổ nhảy chỗ trước khi nhả chuột thì mất cú bấm.
 */
export const selectDockedWindows = createSelector(
  [(state: RootState) => state.windows.entities],
  (entities): WindowInstance[] =>
    Object.values(entities)
      .filter((window) => window.open && window.docked)
      .sort((a, b) => a.dockedAt - b.dockedAt),
);

export default windowsSlice.reducer;
