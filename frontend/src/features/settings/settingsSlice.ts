import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { WATER_LEVEL_Y } from '../../services/shipConstants';

export type Theme = 'dark' | 'light';
export type ColorMode = 'height' | 'uniform';

export interface SettingsState {
  theme: Theme;
  pointCount: number;
  pointSize: number;
  colorMode: ColorMode;
  samplingSeed: number;
  showPoints: boolean;
  showPort: boolean;
  portAnimation: boolean;
  slices: number;
  /** Mực nước trong cảnh 3D (m), không phải mớn của tàu. */
  draft: number;
  kg: number;
  showWaterline: boolean;
  autoRotate: boolean;
}

const initialState: SettingsState = {
  theme: 'light',
  pointCount: 90_000,
  pointSize: 0.3,
  colorMode: 'height',
  samplingSeed: 7,
  showPoints: false,
  showPort: true,
  portAnimation: true,
  slices: 64,
  draft: WATER_LEVEL_Y,
  kg: 7.2,
  showWaterline: false,
  autoRotate: false,
};

const { pointCount, samplingSeed, pointSize, colorMode, showPoints, showPort, portAnimation, showWaterline } = initialState;
/** Các mục nút "Khôi phục mặc định" của cửa sổ đám mây điểm đặt lại, lấy từ giá trị lúc mở trang. */
export const pointCloudDefaults = { pointCount, samplingSeed, pointSize, colorMode, showPoints, showPort, portAnimation, showWaterline };

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    updateSettings(state, action: PayloadAction<Partial<SettingsState>>) {
      Object.assign(state, action.payload);
    },
    resetSettings() {
      return initialState;
    },
  },
});

export const { updateSettings, resetSettings } = settingsSlice.actions;

export const selectSettings = (state: RootState): SettingsState => state.settings;
export const selectTheme = (state: RootState): Theme => state.settings.theme;

export default settingsSlice.reducer;
