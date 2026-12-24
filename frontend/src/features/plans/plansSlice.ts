import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { isFields, isPlanData, type PlanData } from '../../services/planData';

/** Phương án người dùng tự lưu. */
export interface SavedPlan extends PlanData {
  name: string;
}

export interface PlansState {
  saved: SavedPlan[];
  /** Số phương án đã lưu nhưng dữ liệu hỏng, không mở được. */
  broken: number;
}

/** Giữ nguyên khóa cũ để các phương án đã lưu trước đây vẫn mở được. */
const STORAGE_KEY = 'tinh-on-dinh-plans';
const MAX_PLANS = 10;

const isSavedPlan = (value: unknown): value is SavedPlan => isFields(value) && typeof value.name === 'string' && isPlanData(value);

function readPlans(): PlansState {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    const items: unknown[] = Array.isArray(parsed) ? parsed : [];
    const saved = items.filter(isSavedPlan);
    return { saved, broken: items.length - saved.length };
  } catch {
    return { saved: [], broken: 0 };
  }
}

export function writePlans(plans: SavedPlan[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
}

const plansSlice = createSlice({
  name: 'plans',
  initialState: readPlans,
  reducers: {
    savePlan(state, action: PayloadAction<SavedPlan>) {
      state.saved = [action.payload, ...state.saved].slice(0, MAX_PLANS);
    },
    removePlan(state, action: PayloadAction<number>) {
      state.saved.splice(action.payload, 1);
    },
  },
});

export const { savePlan, removePlan } = plansSlice.actions;

export const selectSavedPlans = (state: RootState): SavedPlan[] => state.plans.saved;

export default plansSlice.reducer;
