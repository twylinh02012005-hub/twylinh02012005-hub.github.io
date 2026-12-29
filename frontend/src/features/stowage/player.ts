import type { PayloadAction } from '@reduxjs/toolkit';
import { carryOut, endLift, finishLift, raw } from './crane';
import { dropStaleRefs, type StowageState } from './state';

/** Mở lại lượt cẩu đã xong, ranh giới đặt ở cuối. Lượt có bơm nước dằn thì trả két về lúc đầu lượt. */
function reopen(state: StowageState): void {
  const { lastRun } = state;
  if (!lastRun) return;
  const { order, kind, bulk, epoch, tanks } = lastRun;
  if (tanks) Object.assign(state, raw(tanks));
  state.lift = { done: raw(order), queue: [], total: order.length, paused: true, kind, bulk, epoch };
  state.lastRun = null;
}

/**
 * Thao tác thay cả lô hàng trong lúc đang tua: đưa tàu về cuối lượt trước đã. Chỗ đang xem không phải kết quả
 * làm hàng, nên không được trở thành trạng thái trước của thao tác mới.
 */
export function leaveReplay(state: StowageState): void {
  if (state.lift?.viewing) finishLift(state);
}

export const playerReducers = {
  /** Tua tới lúc đã làm xong `n` container. Không phải thao tác làm hàng: không ghi nhật ký, không thêm bước hoàn tác. */
  seekCrane(state: StowageState, action: PayloadAction<number>) {
    if (!Number.isFinite(action.payload)) return;
    if (!state.lift) {
      if (!state.lastRun || action.payload >= state.lastRun.order.length) return;
      reopen(state);
    }
    const lift = state.lift!;
    const order = [...raw(lift.done), ...raw(lift.queue)];
    const from = lift.done.length;
    const to = Math.min(Math.max(Math.round(action.payload), 0), order.length);
    if (to > from) carryOut(state, lift.kind, order.slice(from, to));
    if (to < from) carryOut(state, lift.kind === 'load' ? 'discharge' : 'load', order.slice(to, from));
    lift.paused = true;
    lift.viewing = true;
    if (to !== from) {
      lift.epoch += 1;
      lift.done = order.slice(0, to);
      lift.queue = order.slice(to);
    }
    if (lift.queue.length) dropStaleRefs(state);
    else endLift(state);
  },
  /** Cất thanh xem lại của lượt đã xong. */
  closeRun(state: StowageState) { state.lastRun = null; },
};
