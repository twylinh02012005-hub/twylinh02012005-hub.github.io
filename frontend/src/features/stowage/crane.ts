import { isDraft, original, type PayloadAction } from '@reduxjs/toolkit';
import type { CargoContainer } from '../../services/stowage';
import { bayTurn } from '../../services/workPlan';
import { addingPicks, pumpsWhenEmpty } from './rules';
import { dropStaleRefs, emptyShipBallast, say, type StowageState } from './state';

/** Nói rõ vừa bơm tới mức nào. */
export const EMPTY_NOTE = {
  berth: 'Đã bơm ít nước dằn, tàu vẫn ổn định khi nằm cầu. Trước khi rời bến, chọn mức Ra biển ở mục Vùng nước tại cảng.',
  sea: 'Đã bơm mức nước dằn ít nhất để tàu đủ mớn và chân vịt ngập hết.',
} as const;

/** Mảng gốc: duyệt bản nháp của Immer phải bọc từng container. Chỉ dùng khi reducer chưa sửa mảng đó tại chỗ. */
export const raw = <T,>(value: T): T => (isDraft(value) ? original(value as object) as T : value);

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
  // Trong một tầng, cẩu làm từ mạn phải (xa cầu tàu) vào mạn trái.
  const queue = [...cargo].sort((a,b) => Number(a.zone === 'deck') - Number(b.zone === 'deck')
    || bayTurn(a.bay) - bayTurn(b.bay) || a.bay - b.bay || a.tier - b.tier || b.row - a.row);
  state.lift = { done: [], queue, total: queue.length, paused: false, kind: 'load', bulk: !append, epoch: 0 };
}

export function stageDischarge(state: StowageState, cargo: CargoContainer[], bulk = false): void {
  if (!cargo.length) return;
  if (state.lift && addingPicks(state.lift)) {
    // Hàng boong đi trước thì nắp hầm mới mở được; cùng vùng thì theo thứ tự người dùng bấm.
    state.lift.queue = [...raw(state.lift.queue), ...cargo].sort((a, b) => Number(b.zone === 'deck') - Number(a.zone === 'deck'));
    state.lift.total += cargo.length;
    return;
  }
  // Dỡ hàng boong trước, trong mỗi vùng dỡ từng bay từ tầng trên xuống.
  const queue = [...cargo].sort((a, b) => Number(b.zone === 'deck') - Number(a.zone === 'deck')
    || bayTurn(a.bay) - bayTurn(b.bay) || a.bay - b.bay || b.tier - a.tier || b.row - a.row);
  state.lift = { done: [], queue, total: queue.length, paused: false, kind: 'discharge', bulk, epoch: 0 };
  if (state.speed) return;
  finishLift(state);
  // Chọn Tức thời là không xem cẩu làm, nên cũng không có gì để tua.
  state.lastRun = null;
}

/** Kết thúc lượt cẩu và giữ lại để xem; tàu vừa dỡ hết hàng thì bơm nước dằn. */
export function endLift(state: StowageState): void {
  const { lift } = state;
  if (!lift) return;
  const { kind, bulk, epoch } = lift;
  state.lastRun = { order: [...raw(lift.done), ...raw(lift.queue)], kind, bulk, epoch };
  if (pumpsWhenEmpty(state, state.containers.length)) {
    state.lastRun.tanks = { ballastFill: state.ballastFill, tankFills: raw(state.tankFills) };
    Object.assign(state, emptyShipBallast(state.emptyBallast, state.tankFills));
    // Mức nước vừa đổi không do kéo thanh trượt, nên lần kéo sau là một bước hoàn tác mới.
    state.lastEdit = null;
    say(state, `Tàu đã hết hàng. ${EMPTY_NOTE[state.emptyBallast]}`);
  }
  state.lift = null;
  dropStaleRefs(state);
}

/** Đưa thêm hàng lên tàu (xếp) hoặc bỏ khỏi tàu (dỡ). */
export function carryOut(state: StowageState, kind: 'load' | 'discharge', cargo: readonly CargoContainer[]): void {
  if (!cargo.length) return;
  const aboard = raw(state.containers);
  if (kind === 'load') state.containers = [...aboard, ...cargo];
  else {
    const ids = new Set(cargo.map((c) => c.id));
    state.containers = aboard.filter((c) => !ids.has(c.id));
  }
}

export function finishLift(state: StowageState): void {
  if (!state.lift) return;
  carryOut(state, state.lift.kind, raw(state.lift.queue));
  endLift(state);
}

/** Cẩu làm xong các container `pick` chọn trong hàng đợi. */
function landItems(state: StowageState, pick: (item: CargoContainer, index: number) => boolean): void {
  const { lift } = state;
  if (!lift || lift.paused) return;
  const queue = raw(lift.queue);
  const landed = queue.filter(pick);
  if (!landed.length) return;
  carryOut(state, lift.kind, landed);
  const gone = new Set(landed);
  lift.done = [...raw(lift.done), ...landed];
  lift.queue = queue.filter((c) => !gone.has(c));
  if (lift.queue.length) dropStaleRefs(state);
  else endLift(state);
}

export const craneReducers = {
  setCraneSpeed(state: StowageState, action: PayloadAction<StowageState['speed']>) {
    state.speed = action.payload;
    if (!state.speed) finishLift(state);
  },
  completeCrane(state: StowageState) { finishLift(state); },
  /** Dừng, hoặc chạy tiếp từ chỗ đang xem. */
  pauseCrane(state: StowageState) {
    const { lift } = state;
    if (!lift) return;
    lift.paused = !lift.paused;
    if (lift.paused) return;
    lift.viewing = false;
    // Lượt trước đã kết thúc bằng Tức thời: chạy lại thì cần một tốc độ xem được.
    if (!state.speed) state.speed = 10;
  },
  landCargo(state: StowageState) { landItems(state, (_item, index) => index === 0); },
  landCargoAt(state: StowageState, action: PayloadAction<number>) {
    landItems(state, (item) => item.id === action.payload);
  },
  /** Hai cẩu cùng đặt xong trong một khung hình thì ghi một lần. */
  landCargoBatch(state: StowageState, action: PayloadAction<number[]>) {
    landItems(state, (item) => action.payload.includes(item.id));
  },
  /** Làm xong ngay chừng này container đầu hàng đợi. */
  landNext(state: StowageState, action: PayloadAction<number>) {
    landItems(state, (_item, index) => index < action.payload);
  },
};
