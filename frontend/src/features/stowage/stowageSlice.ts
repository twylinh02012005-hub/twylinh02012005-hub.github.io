import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import {
  BAY_TIER_CAPS,
  MAX_DECK_TIERS,
  MAX_HOLD_TIERS,
  initialStow,
  nextContainerId,
  rowsForBay,
  stackHeight,
  topContainer,
  type CargoContainer,
  type CargoZone,
  type PortId,
} from '../../services/stowage';

export type PlanMode = 'add' | 'remove' | 'move';

export interface StowageState {
  containers: CargoContainer[];
  mode: PlanMode;
  selectedPort: PortId;
  newWeight: number;
  moveSource: { bay: number; row: number } | null;
  ballastFill: number;
  density: number;
  hatchOpen: boolean;
}

const initialState: StowageState = {
  containers: initialStow(11),
  mode: 'add',
  selectedPort: 'danang',
  newWeight: 14,
  moveSource: null,
  ballastFill: 0.55,
  density: 1.025,
  hatchOpen: false,
};

function canStack(state: StowageState, bay: number, row: number, zone: CargoZone): boolean {
  if (zone === 'deck' && BAY_TIER_CAPS[bay] <= 0) return false;
  const [rowStart, rowEnd] = rowsForBay(bay, zone);
  if (row < rowStart || row > rowEnd) return false;
  const limit =
    zone === 'deck'
      ? Math.min(MAX_DECK_TIERS, BAY_TIER_CAPS[bay] + 2)
      : MAX_HOLD_TIERS;
  return stackHeight(state.containers, bay, row, zone) < limit;
}

function topOverall(state: StowageState, bay: number, row: number): CargoContainer | null {
  const deckTop = topContainer(state.containers, bay, row, 'deck');
  const holdTop = topContainer(state.containers, bay, row, 'hold');
  return state.hatchOpen ? (holdTop ?? deckTop) : (deckTop ?? holdTop);
}

const stowageSlice = createSlice({
  name: 'stowage',
  initialState,
  reducers: {
    setPlanMode(state, action: PayloadAction<PlanMode>) {
      state.mode = action.payload;
      state.moveSource = null;
    },
    setSelectedPort(state, action: PayloadAction<PortId>) {
      state.selectedPort = action.payload;
    },
    setNewWeight(state, action: PayloadAction<number>) {
      state.newWeight = action.payload;
    },
    setBallastFill(state, action: PayloadAction<number>) {
      state.ballastFill = Math.min(Math.max(action.payload, 0), 1);
    },
    setDensity(state, action: PayloadAction<number>) {
      state.density = action.payload;
    },
    setHatchOpen(state, action: PayloadAction<boolean>) {
      state.hatchOpen = action.payload;
      state.moveSource = null;
    },
    planClick(state, action: PayloadAction<{ bay: number; row: number }>) {
      const { bay, row } = action.payload;

      if (state.mode === 'add') {
        const zone: CargoZone = state.hatchOpen ? 'hold' : 'deck';
        if (!canStack(state, bay, row, zone)) return;
        const id = nextContainerId(state.containers);
        state.containers.push({
          id,
          bay,
          row,
          tier: stackHeight(state.containers, bay, row, zone),
          zone,
          port: state.selectedPort,
          weight: state.newWeight,
          shade: id % 4,
        });
        return;
      }

      if (state.mode === 'remove') {
        const top = topOverall(state, bay, row);
        if (!top) return;
        state.containers = state.containers.filter((item) => item.id !== top.id);
        return;
      }

      // move: lần bấm đầu chọn ô nguồn, lần bấm sau chọn ô đích (cùng vùng hầm/boong).
      if (!state.moveSource) {
        if (topOverall(state, bay, row)) {
          state.moveSource = { bay, row };
        }
        return;
      }
      const source = state.moveSource;
      if (source.bay === bay && source.row === row) {
        state.moveSource = null;
        return;
      }
      const moving = topOverall(state, source.bay, source.row);
      if (!moving) {
        state.moveSource = null;
        return;
      }
      if (!canStack(state, bay, row, moving.zone)) return;
      const destTier = stackHeight(state.containers, bay, row, moving.zone);
      state.containers = state.containers.filter((item) => item.id !== moving.id);
      state.containers.push({ ...moving, bay, row, tier: destTier });
      state.moveSource = null;
    },
    cancelMove(state) {
      state.moveSource = null;
    },
    resetStow() {
      return { ...initialState, containers: initialStow(11) };
    },
  },
});

export const {
  setPlanMode,
  setSelectedPort,
  setNewWeight,
  setBallastFill,
  setDensity,
  setHatchOpen,
  planClick,
  cancelMove,
  resetStow,
} = stowageSlice.actions;

export const selectStowage = (state: RootState): StowageState => state.stowage;

export default stowageSlice.reducer;
