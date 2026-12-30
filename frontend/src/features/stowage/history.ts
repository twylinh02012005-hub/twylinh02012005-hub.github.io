import { current } from '@reduxjs/toolkit';
import { formatFixed, formatNumber } from '../../utils/math';
import { afterLift, cargoAfterLoading } from './rules';
import type { LogKind, OperationRecord, OpKind } from '../../services/operations';
import { leaveReplay } from './player';
import { say, type StowageState } from './state';

const MAX_LOG = 40;
const MAX_UNDO = 20;

/**
 * Mở một dòng nhật ký. `continues`: lượt cẩu đang chạy vẫn làm tiếp nên tính từ lúc nó xong; ngược lại thao tác này
 * cắt ngang lượt cẩu nên tính từ số hàng thật đang có trên tàu.
 */
function openEntry(state: StowageState, kind: LogKind, label: string, continues: boolean): void {
  const snapshot = current(state);
  const { lift, containers, density } = snapshot;
  state.opCounter += 1;
  state.logOp = {
    id: state.opCounter,
    kind,
    label,
    before: continues ? afterLift(snapshot) : { containers, tanks: snapshot.tankFills ?? snapshot.ballastFill, density },
    cut: lift && !continues ? `dừng ở ${lift.done.length}/${lift.total}` : undefined,
  };
}

/** Ghi nhận thao tác: lưu ảnh chụp danh sách container trước khi thay đổi. `continues`: thao tác nối vào lượt cẩu đang chạy. */
export function record(state: StowageState, kind: OpKind, label: string, continues = kind === 'load'): void {
  // Chụp trước khi hủy lượt cẩu: hàng đang chờ xếp vẫn thuộc trạng thái trước thao tác.
  // Hàng đang chờ dỡ còn nằm trên tàu nên không cộng thêm.
  const snapshot = current(state);
  const previous = continues ? afterLift(snapshot).containers : cargoAfterLoading(snapshot);
  openEntry(state, kind, label, continues);
  if (!continues) state.lift = null;
  state.lastRun = null;
  const entry: OperationRecord = { id: state.opCounter, kind, label };
  // Xếp thêm thì hàng của thao tác trước còn chờ cẩu vẫn thuộc trạng thái trước; thao tác khác hủy lượt cẩu nên không tính.
  state.lastOp = { ...entry, prevContainers: continues ? previous : snapshot.containers, prevTanks: state.tankFills ?? state.ballastFill, prevDensity: state.density };
  const {ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,cargoSeed} = snapshot;
  // Chỉ nạp phương án mới đổi cảng đang cập, nên chỉ hoàn tác việc đó mới trả cảng về.
  const berth = kind === 'lesson' || kind === 'reset' ? { origin: snapshot.origin } : {};
  state.history = [...state.history, {...berth,containers:previous,ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,cargoSeed,label}].slice(-MAX_UNDO);
  state.lastEdit = null;
  if (kind === 'auto' || kind === 'reset') state.scenarioId = undefined;
  state.log = [entry, ...state.log].slice(0, MAX_LOG);
}

/** Ghi nhận trước khi chỉnh nước dằn hoặc tỷ trọng, để hoàn tác riêng mà không đụng tới hàng. */
export function recordEdit(state: StowageState, kind: 'ballast' | 'density'): void {
  // Tua lại lượt có bơm nước dằn sẽ trả két về đầu lượt, làm mất lần chỉnh này.
  if (state.lastRun?.tanks) state.lastRun = null;
  if (state.lastEdit === kind) return;
  const { ballastFill, tankFills, density } = state;
  const label = kind === 'ballast' ? 'Chỉnh nước dằn' : 'Đổi tỷ trọng nước';
  openEntry(state, kind, label, true);
  state.history.push({ ballastFill, tankFills: tankFills && { ...tankFills }, density, label });
  if (state.history.length > MAX_UNDO) state.history.shift();
  state.lastEdit = kind;
}

/** Ghi mức trước và sau vào tên dòng nhật ký; kéo thanh trượt nhiều bước vẫn là một dòng. */
export function labelEdit(state: StowageState): void {
  const start = state.history[state.history.length - 1];
  if (!state.logOp || !start) return;
  state.logOp.label = state.lastEdit === 'ballast'
    ? `${start.label} ${ballastChange(start.ballastFill, state.ballastFill)}`
    : `${start.label} ${formatFixed(start.density, 3)} → ${formatFixed(state.density, 3)} t/m³`;
}

export const ballastChange = (from: number, to: number): string => `${formatNumber(from * 100, 0)}% → ${formatNumber(to * 100, 0)}%`;

export const historyReducers = {
  undo(state: StowageState) {
    leaveReplay(state);
    const last = state.history.pop();
    if (!last) {
      say(state, 'Không còn thao tác để hoàn tác.');
      return;
    }
    const { label, ...previous } = last;
    // Hoàn tác nước dằn hoặc tỷ trọng thì lượt cẩu vẫn làm tiếp.
    openEntry(state, 'undo', `Hoàn tác: ${label}`, !previous.containers);
    Object.assign(state, previous);
    state.lastEdit = null;
    if (previous.containers || state.lastRun?.tanks) state.lastRun = null;
    if (previous.containers) {
      state.lift = null;
      state.moveSource = null;
      state.lastOp = null;
    }
    say(state, 'Đã hoàn tác thao tác trước.');
  },
};
