import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { HydrostaticsResult } from '../../types/ship';

export interface HydroState {
  result: HydrostaticsResult | null;
  status: 'idle' | 'ready' | 'empty';
}

const initialState: HydroState = { result: null, status: 'idle' };

const hydroSlice = createSlice({
  name: 'hydro',
  initialState,
  reducers: {
    setHydroResult(state, action: PayloadAction<HydrostaticsResult | null>) {
      state.result = action.payload;
      state.status = action.payload ? 'ready' : 'empty';
    },
    resetHydro() {
      return initialState;
    },
  },
});

export const { setHydroResult, resetHydro } = hydroSlice.actions;

export const selectHydro = (state: RootState): HydroState => state.hydro;

export default hydroSlice.reducer;
