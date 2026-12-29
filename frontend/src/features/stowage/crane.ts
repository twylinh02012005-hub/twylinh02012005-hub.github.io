import { original, type PayloadAction } from '@reduxjs/toolkit';
import type { CargoContainer } from '../../services/stowage';
import { bayTurn } from '../../services/workPlan';
import { pumpsWhenEmpty } from './rules';
import { dropStaleRefs, sailingBallast, say, type StowageState } from './state';

/** `aboard`: hàng quá cảnh đã có trên tàu, cẩu không phải xếp. */
export function stageCargo(state: StowageState, cargo: CargoContainer[], append = false, animate = true, aboard: CargoContainer[] = []) {
  if (!append) state.containers = [...aboard];
  if (!cargo.length || !animate || !state.speed) {
    state.containers.push(...cargo);
    return;
  }
  if (append && state.lift) {
    state.lift.queue.push(...cargo);
    state.lift.total += cargo.length;
    return;
  }
  const queue = [...cargo].sort((a,b) => Number(a.zone === 'deck') - Number(b.zone === 'deck')
    || bayTurn(a.bay) - bayTurn(b.bay) || a.bay - b.bay || a.tier - b.tier || a.row - b.row);
  state.lift = {queue, index: 0, total: queue.length, paused: false, kind: 'load', bulk: !append};
}

export function stageDischarge(state: StowageState, cargo: CargoContainer[], bulk = false): void {
  if (!cargo.length) return;
  // Dỡ hàng boong trước, trong mỗi vùng dỡ từng bay từ tầng trên xuống.
  const queue = [...cargo].sort((a, b) => Number(b.zone === 'deck') - Number(a.zone === 'deck')
    || bayTurn(a.bay) - bayTurn(b.bay) || a.bay - b.bay || b.tier - a.tier || a.row - b.row);
  state.lift = { queue, index: 0, total: queue.length, paused: false, kind: 'discharge', bulk };
  if (!state.speed) finishLift(state);
}

/** Kết thúc lượt cẩu; tàu vừa dỡ hết hàng thì bơm nước dằn. */
function endLift(state: StowageState): void {
  if (pumpsWhenEmpty(state, state.containers.length)) {
    Object.assign(state, sailingBallast(state.tankFills));
    // Mức nước vừa đổi không do kéo thanh trượt, nên lần kéo sau là một bước hoàn tác mới.
    state.lastEdit = null;
    say(state, 'Tàu đã hết hàng. Đã bơm nước dằn để tàu đủ mớn và chân vịt ngập hết.');
  }
  state.lift = null;
  dropStaleRefs(state);
}

function finishLift(state: StowageState) {
  if (!state.lift) return;
  const {queue, kind} = state.lift;
  if (queue.length) {
    const ids = new Set(queue.map((item) => item.id));
    if (kind === 'discharge') state.containers = state.containers.filter((item) => !ids.has(item.id));
    else state.containers.push(...queue);
  }
  endLift(state);
}

/** Cẩu làm xong các container `pick` chọn trong hàng đợi. Đọc mảng gốc, vì duyệt bản nháp của Immer phải bọc từng container. */
function landItems(state: StowageState, pick: (item: CargoContainer, index: number) => boolean): void {
  const { lift } = state;
  if (!lift || lift.paused) return;
  const queue = original(lift.queue) ?? lift.queue;
  const landed = new Set(queue.filter(pick));
  if (!landed.size) return;
  const rest = queue.filter((c) => !landed.has(c));
  if (lift.kind === 'discharge') {
    const ids = new Set([...landed].map((c) => c.id));
    state.containers = (original(state.containers) ?? state.containers).filter((c) => !ids.has(c.id));
  } else state.containers.push(...landed);
  if (!rest.length) {
    endLift(state);
    return;
  }
  lift.queue = rest;
  lift.index = lift.total - rest.length;
  dropStaleRefs(state);
}

export const craneReducers = {
  setCraneSpeed(state: StowageState, action: PayloadAction<StowageState['speed']>) {
    state.speed = action.payload;
    if (!state.speed) finishLift(state);
  },
  completeCrane(state: StowageState) { finishLift(state); },
  pauseCrane(state: StowageState) {
    if (state.lift) state.lift.paused = !state.lift.paused;
  },
  landCargo(state: StowageState) { landItems(state, (_item, index) => index === 0); },
  landCargoAt(state: StowageState, action: PayloadAction<number>) {
    landItems(state, (item) => item.id === action.payload);
  },
  /** Hai cẩu cùng đặt xong trong một khung hình thì ghi một lần. */
  landCargoBatch(state: StowageState, action: PayloadAction<number[]>) {
    landItems(state, (item) => action.payload.includes(item.id));
  },
};
