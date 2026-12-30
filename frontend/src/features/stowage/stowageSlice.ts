import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { PortChoice } from '../../services/portOrder';
import { adjustBallast } from '../../services/tanks';
import { clampWeight, MAX_GROSS, TARE } from '../../services/containerWeight';
import { BERTH_RANGE, DENSITY_RANGE } from '../../services/shipConstants';
import { cargoReducers } from './cargo';
import { craneReducers } from './crane';
import { historyReducers, labelEdit, recordEdit } from './history';
import { planReducers } from './plan';
import { playerReducers } from './player';
import { emptyShipBallast, finiteIn, initialState, say, type EmptyBallast, type Notice, type PlanMode, type StowageState } from './state';

const stowageSlice = createSlice({
  name: 'stowage',
  initialState,
  reducers: {
    ...craneReducers,
    ...playerReducers,
    ...cargoReducers,
    ...planReducers,
    ...historyReducers,
    setPlanMode(state, action: PayloadAction<PlanMode>) {
      state.mode = action.payload;
      state.observing = false;
      state.moveSource = null;
    },
    setSelectedPort(state, action: PayloadAction<PortChoice>) {
      // Cảng ngoài tuyến không có thứ tự dỡ nên không chọn cho hàng mới.
      state.selectedPort = action.payload === 'other' ? 'auto' : action.payload;
    },
    setCargoOptions(state, action: PayloadAction<Partial<Pick<StowageState, "feet" | "origin" | "placement" | "randomWeight" | "observing">>>) {
      Object.assign(state, action.payload);
      state.newWeight = clampWeight(state.newWeight, state.feet);
    },
    setNewWeight(state, action: PayloadAction<number>) {
      state.newWeight = finiteIn(action.payload, TARE[state.feet], MAX_GROSS, state.newWeight);
    },
    setBallastFill(state, action: PayloadAction<number>) {
      const fill = finiteIn(action.payload, 0, 1, state.ballastFill);
      if (fill === state.ballastFill) return;
      recordEdit(state, 'ballast');
      state.ballastFill = fill;
      if (state.tankFills) state.tankFills = adjustBallast(state.tankFills, state.ballastFill);
      labelEdit(state);
    },
    setDensity(state, action: PayloadAction<number>) {
      const density = finiteIn(action.payload, DENSITY_RANGE.min, DENSITY_RANGE.max, state.density);
      if (density === state.density) return;
      recordEdit(state, 'density');
      state.density = density;
      labelEdit(state);
    },
    setHatchOpen(state, action: PayloadAction<boolean>) {
      if (state.lift) {
        say(state, 'Chờ cẩu hoàn tất trước khi đóng hoặc mở nắp hầm.');
        return;
      }
      state.hatchOpen = action.payload;
      state.moveSource = null;
    },
    selectContainer(state, action: PayloadAction<number | null>) {
      state.selectedId = action.payload;
    },
    /** Chọn mức nước dằn khi hết hàng; tàu đang không có hàng thì bơm luôn. */
    setEmptyBallast(state, action: PayloadAction<EmptyBallast>) {
      state.emptyBallast = action.payload;
      if (state.containers.length || state.lift) return;
      state.lastEdit = null;
      recordEdit(state, 'ballast');
      Object.assign(state, emptyShipBallast(state.emptyBallast, state.tankFills));
      labelEdit(state);
      state.lastEdit = null;
    },
    setBerthDepth(state, action: PayloadAction<number>) {
      state.berthDepth = finiteIn(action.payload, BERTH_RANGE.min, BERTH_RANGE.max, state.berthDepth);
    },
    setColorBy(state, action: PayloadAction<StowageState['colorBy']>) {
      state.colorBy = action.payload;
    },
    setNotice(state, action: PayloadAction<Notice | string | null>) {
      const { payload } = action;
      state.notice = typeof payload === 'string' ? { text: payload } : payload;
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
  setCraneSpeed, pauseCrane, completeCrane, landCargo, landCargoAt, landCargoBatch, landNext,
  seekCrane, closeRun,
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
  restowCargo,
  cancelMove,
  resetStow,
  undo,
  loadPlan,
  restoreSession,
  setBerthDepth,
  setEmptyBallast,
  setColorBy,
  setNotice,
  setCompactPlan,
  setFocusedBay,
} = stowageSlice.actions;

export const selectStowage = (state: RootState): StowageState => state.stowage;

export { emptyShipBallast } from './state';
export type { CraneSpeed, EmptyBallast, Lift, LoadSnapshot, LoggedOperation, PastRun, Notice, PlanMode, StowageState } from './state';
export {
  addingPicks, afterLift, canStack, cargoAfterLoading, cargoInPlacement, hatchClosed, isContainerAccessible, pickableCargo, placementTier, rehandledFor,
} from './rules';

export default stowageSlice.reducer;
