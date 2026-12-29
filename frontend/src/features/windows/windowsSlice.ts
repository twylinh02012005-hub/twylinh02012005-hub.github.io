import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { updateUi } from '../ui/uiSlice';
import { DOCK_WIDTH, windowCatalog, windowIds, type WindowId } from './windowCatalog';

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
  /** Khung 3D phóng to thì ẩn các cửa sổ đang mở: cửa sổ có `z` không quá mốc này. Cửa sổ mở sau đó vẫn hiện. */
  hiddenUpTo: number;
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
  hiddenUpTo: 0,
};

const isShown = ({ open, z }: WindowInstance, { hiddenUpTo }: WindowsState): boolean => open && z > hiddenUpTo;

/** Cửa sổ đã đóng không nhớ là đang ghim hay phóng to, để mở lại luôn là cửa sổ nổi. */
function close(window: WindowInstance): void {
  window.open = false;
  window.docked = false;
  window.maximized = false;
}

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
    /** Mở và ghim bên phải, để vẫn thấy cảnh 3D trong lúc thao tác. */
    openWindowBeside(state, action: PayloadAction<WindowId>) {
      const window = state.entities[action.payload];
      state.zCounter += 1;
      window.z = state.zCounter;
      if (!window.docked) window.dockedAt = state.zCounter;
      Object.assign(window, { open: true, docked: true, maximized: false });
    },
    closeWindow(state, action: PayloadAction<WindowId>) {
      close(state.entities[action.payload]);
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
      // Cửa sổ mở mà đang ẩn sau khung 3D phóng to thì đưa ra, không đóng.
      if (isShown(window, state)) {
        close(window);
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
      for (const id of windowIds) close(state.entities[id]);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(updateUi, (state, { payload }) => {
      if (payload.viewerMaximized !== undefined) state.hiddenUpTo = payload.viewerMaximized ? state.zCounter : 0;
    });
  },
});

export const {
  openWindow,
  openWindowBeside,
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
  [selectWindows, (state: RootState) => state.ui.dockFull, (state: RootState) => state.ui.viewerMaximized],
  (windows, dockFull, viewerMaximized): boolean =>
    // Khi khung 3D phóng to thì không có bảng dưới.
    (dockFull && !viewerMaximized) || Object.values(windows.entities).some((window) => window.maximized && isShown(window, windows)),
);
/** Cửa sổ nổi (chưa dock) để WindowLayer render. */
export const selectFloatingWindows = createSelector(
  [selectWindows],
  (windows): WindowInstance[] =>
    Object.values(windows.entities)
      .filter((window) => isShown(window, windows) && !window.docked)
      .sort((a, b) => a.z - b.z),
);
/**
 * Cửa sổ đã ghim vào panel phải để DockPanel render, xếp theo lúc ghim.
 * Không xếp theo `z`: nhấn chuột làm `z` tăng, cửa sổ nhảy chỗ trước khi nhả chuột thì mất cú bấm.
 */
export const selectDockedWindows = createSelector(
  [selectWindows],
  (windows): WindowInstance[] =>
    Object.values(windows.entities)
      .filter((window) => isShown(window, windows) && window.docked)
      .sort((a, b) => a.dockedAt - b.dockedAt),
);
/** Bề rộng panel phải (px), 0 khi không ghim cửa sổ nào. */
export const selectDockWidth = createSelector([selectDockedWindows], (docked): number => (docked.length
  ? Math.min(DOCK_WIDTH.max, Math.max(DOCK_WIDTH.min, ...docked.map(({ id }) => windowCatalog[id].width))) : 0));

export default windowsSlice.reducer;
