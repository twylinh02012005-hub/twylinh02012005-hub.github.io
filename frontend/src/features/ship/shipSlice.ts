import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { Bounds3, ShipModelMeta } from '../../types/ship';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ShipState {
  modelUrl: string;
  meta: ShipModelMeta | null;
  cloudBounds: Bounds3 | null;
  status: LoadStatus;
  error: string | null;
  pointCount: number;
  sampleMs: number;
}

const initialState: ShipState = {
  modelUrl: 'https://lasanmarine.com/cong-cu/mo-phong-xep-do-tau-container/',
  meta: null,
  cloudBounds: null,
  status: 'idle',
  error: null,
  pointCount: 0,
  sampleMs: 0,
};

const shipSlice = createSlice({
  name: 'ship',
  initialState,
  reducers: {
    setModelUrl(state, action: PayloadAction<string>) {
      state.modelUrl = action.payload;
      state.meta = null;
      state.status = 'idle';
      state.error = null;
    },
    setModelStatus(state, action: PayloadAction<{ status: LoadStatus; error?: string | null }>) {
      state.status = action.payload.status;
      state.error = action.payload.error ?? null;
    },
    setModelMeta(state, action: PayloadAction<ShipModelMeta>) {
      state.meta = action.payload;
    },
    setPointStats(state, action: PayloadAction<{ count: number; sampleMs: number; bounds: Bounds3 }>) {
      state.pointCount = action.payload.count;
      state.sampleMs = action.payload.sampleMs;
      state.cloudBounds = action.payload.bounds;
    },
  },
});

export const { setModelUrl, setModelStatus, setModelMeta, setPointStats } = shipSlice.actions;

export const selectShip = (state: RootState): ShipState => state.ship;

export default shipSlice.reducer;
