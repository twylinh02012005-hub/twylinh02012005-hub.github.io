import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { Bounds3, ShipModelMeta } from '../../types/ship';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ShipState {
  meta: ShipModelMeta | null;
  cloudBounds: Bounds3 | null;
  status: LoadStatus;
  error: string | null;
  pointCount: number;
  sampleMs: number;
}

const initialState: ShipState = {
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
    /** Dựng xong mô hình thì ghi mọi thông tin trong một lần. */
    setShipModel(_state, action: PayloadAction<ShipState>) {
      return action.payload;
    },
  },
});

export const { setShipModel } = shipSlice.actions;

export const selectShip = (state: RootState): ShipState => state.ship;

export default shipSlice.reducer;
