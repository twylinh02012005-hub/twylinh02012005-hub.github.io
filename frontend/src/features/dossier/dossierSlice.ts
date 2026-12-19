import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { HydrostaticRow, ImoCriterion, KnPoint, OpsResult, WeatherResult } from '../../types/ship';

export interface DossierState {
  rows: HydrostaticRow[];
  kn: KnPoint[];
  draft: number;
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
}

const initialState: DossierState = {
  rows: [],
  kn: [],
  draft: 0,
  ops: null,
  criteria: [],
  weather: null,
};

const dossierSlice = createSlice({
  name: 'dossier',
  initialState,
  reducers: {
    setDossier(state, action: PayloadAction<DossierState>) {
      state.rows = action.payload.rows;
      state.kn = action.payload.kn;
      state.draft = action.payload.draft;
      state.ops = action.payload.ops;
      state.criteria = action.payload.criteria;
      state.weather = action.payload.weather;
    },
    resetDossier() {
      return initialState;
    },
  },
});

export const { setDossier, resetDossier } = dossierSlice.actions;

export const selectDossier = (state: RootState): DossierState => state.dossier;

export default dossierSlice.reducer;
