import { current } from '@reduxjs/toolkit';
import { cargoAfterLoading } from './rules';
import type { OperationRecord, OpKind, StowageState } from './state';

const MAX_LOG = 40;
const MAX_UNDO = 20;

/** Ghi nhận thao tác: lưu ảnh chụp danh sách container trước khi thay đổi. */
export function record(state: StowageState, kind: OpKind, label: string): void {
  // Chụp trước khi hủy lượt cẩu: hàng đang chờ xếp vẫn thuộc trạng thái trước thao tác.
  // Hàng đang chờ dỡ còn nằm trên tàu nên không cộng thêm.
  const snapshot = current(state);
  const previous = cargoAfterLoading(snapshot);
  if (kind !== "load") state.lift = null;
  state.opCounter += 1;
  const entry: OperationRecord = { id: state.opCounter, kind, label };
  state.lastOp = { ...entry, prevContainers: snapshot.containers, prevTanks: state.tankFills ?? state.ballastFill, prevDensity: state.density };
  const {ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,cargoSeed,compactPlan} = snapshot;
  state.history = [...state.history, {containers:previous,ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,cargoSeed,compactPlan}].slice(-MAX_UNDO);
  state.lastEdit = null;
  if (kind === 'auto' || kind === 'reset') state.scenarioId = undefined;
  state.log = [entry, ...state.log].slice(0, MAX_LOG);
}

/** Ghi nhận trước khi chỉnh nước dằn hoặc tỷ trọng, để hoàn tác riêng mà không đụng tới hàng. */
export function recordEdit(state: StowageState, kind: 'ballast' | 'density'): void {
  if (state.lastEdit === kind) return;
  const { ballastFill, tankFills, density } = state;
  state.history.push({ ballastFill, tankFills: tankFills && { ...tankFills }, density });
  if (state.history.length > MAX_UNDO) state.history.shift();
  state.lastEdit = kind;
}

export const historyReducers = {
  undo(state: StowageState) {
    const previous = state.history.pop();
    if (!previous) {
      state.notice = 'Không còn thao tác để hoàn tác.';
      return;
    }
    Object.assign(state, previous);
    state.lastEdit = null;
    if (previous.containers) {
      state.lift = null;
      state.moveSource = null;
      state.lastOp = null;
    }
    state.notice = 'Đã hoàn tác thao tác trước.';
  },
};
