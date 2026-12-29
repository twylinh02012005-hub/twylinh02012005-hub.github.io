import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { PortId } from '../../services/stowage';
import { adjustBallast } from '../../services/tanks';
import { cargoReducers } from './cargo';
import { craneReducers } from './crane';
import { historyReducers, labelEdit, recordEdit } from './history';
import { planReducers } from './plan';
import { initialState, type PlanMode, type StowageState } from './state';

const stowageSlice = createSlice({
  name: 'stowage',
  initialState,
  reducers: {
    ...craneReducers,
    ...cargoReducers,
    ...planReducers,
    ...historyReducers,
    setPlanMode(state, action: PayloadAction<PlanMode>) {
      state.mode = action.payload;
      state.observing = false;
      state.moveSource = null;
    },
    setSelectedPort(state, action: PayloadAction<PortId>) {
      state.selectedPort = action.payload;
    },
    setCargoOptions(state, action: PayloadAction<Partial<Pick<StowageState, "feet" | "origin" | "placement" | "randomWeight" | "observing">>>) { Object.assign(state, action.payload); },
    setNewWeight(state, action: PayloadAction<number>) {
      state.newWeight = action.payload;
    },
    setBallastFill(state, action: PayloadAction<number>) {
      const fill = Math.min(Math.max(action.payload, 0), 1);
      if (fill === state.ballastFill) return;
      recordEdit(state, 'ballast');
      state.ballastFill = fill;
      if (state.tankFills) state.tankFills = adjustBallast(state.tankFills, state.ballastFill);
      labelEdit(state);
    },
    setDensity(state, action: PayloadAction<number>) {
      if (action.payload === state.density) return;
      recordEdit(state, 'density');
      state.density = action.payload;
      labelEdit(state);
    },
    setHatchOpen(state, action: PayloadAction<boolean>) {
      if (state.lift) {
        state.notice = 'Chờ cẩu hoàn tất trước khi đóng hoặc mở nắp hầm.';
        return;
      }
      state.hatchOpen = action.payload;
      state.moveSource = null;
    },
    selectContainer(state, action: PayloadAction<number | null>) {
      state.selectedId = action.payload;
    },
    setBerthDepth(state, action: PayloadAction<number>) {
      state.berthDepth = Math.min(Math.max(action.payload, 4), 30);
    },
    setColorBy(state, action: PayloadAction<StowageState['colorBy']>) {
      state.colorBy = action.payload;
    },
    setNotice(state, action: PayloadAction<string | null>) {
      state.notice = action.payload;
    },
    setCompactPlan(state, action: PayloadAction<boolean>) {
      state.compactPlan = action.payload;
    },
    setFocusedBay(state, action: PayloadAction<number | null>) {
      state.focusedBay = action.payload;
    },
  },
});

export const {
  setCraneSpeed, pauseCrane, completeCrane, landCargo, landCargoAt, landCargoBatch,
  setPlanMode,
  setSelectedPort,
  setCargoOptions,
  setNewWeight,
  setBallastFill,
  setDensity,
  setHatchOpen,
  selectContainer,
  planClick,
  loadAt,
  dischargeContainer,
  moveContainer,
  dischargePort,
  setBookings,
  setCargoSeed,
  runAutoStow,
  applyLesson, applyScenario,
  clearCargo,
  cancelMove,
  resetStow,
  undo,
  loadPlan,
  restoreSession,
  setBerthDepth,
  setColorBy,
  setNotice,
  setCompactPlan,
  setFocusedBay,
} = stowageSlice.actions;

export const selectStowage = (state: RootState): StowageState => state.stowage;

export type { LastOperation, LoadSnapshot, LoggedOperation, PlanMode, StowageState } from './state';
export {
  afterLift, canStack, cargoAfterLoading, cargoInPlacement, hatchClosed, isContainerAccessible, placementTier, rehandledFor,
} from './rules';

export default stowageSlice.reducer;
