import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';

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
  draft: number;
  kg: number;
  showWaterline: boolean;
  autoRotate: boolean;
}

const initialState: SettingsState = {
  theme: 'dark',
  pointCount: 90_000,
  pointSize: 0.3,
  colorMode: 'height',
  samplingSeed: 7,
  showPoints: false,
  showPort: true,
  portAnimation: true,
  slices: 64,
  draft: 6.8,
  kg: 7.2,
  showWaterline: false,
  autoRotate: false,
};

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
