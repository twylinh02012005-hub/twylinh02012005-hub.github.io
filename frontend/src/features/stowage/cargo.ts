import type { PayloadAction } from '@reduxjs/toolkit';
import {
  nextContainerId,
  type BayHalf,
  type CargoContainer,
  type CargoZone,
  type PortId,
} from '../../services/stowage';
import { positionCodeSpaced } from '../../services/autoStow';
import { formatNumber } from '../../utils/math';
import { stageCargo, stageDischarge } from './crane';
import { ballastChange, record } from './history';
import { portName } from './labels';
import { leaveReplay } from './player';
import {
  cargoAfterLoading,
  hatchClosed,
  isContainerAccessible,
  placementTier,
  rehandledFor,
  settleStacks,
  topOverall,
} from './rules';
import { dropStaleRefs, sailingBallast, say, type StowageState } from './state';

function loadContainer(state: StowageState, bay: number, row: number, zone: CargoZone, exactTier?: number, requestedHalf?: BayHalf): void {
  if (state.lift?.kind === 'discharge') {
    say(state, 'Chờ cẩu dỡ xong trước khi xếp hàng mới.');
    return;
  }
  if (state.lift?.viewing) {
    say(state, 'Đang xem lại lúc xếp. Bấm Tiếp tục hoặc Xếp xong ngay rồi mới xếp thêm.');
    return;
  }
  const planned = cargoAfterLoading(state);
  const bow = placementTier(planned, bay, row, zone, state.feet, 'bow');
  const stern = placementTier(planned, bay, row, zone, state.feet, 'stern');
  const half = requestedHalf ?? (bow < 0 || (stern >= 0 && stern < bow) ? 'stern' : 'bow');
  const tier = half === 'bow' ? bow : stern;
  if (tier < 0 || (exactTier !== undefined && tier !== exactTier)) {
    say(state, zone === 'deck'
      ? 'Ô boong không phù hợp. Kiểm tra tầng đỡ, kích thước và sức chứa chồng.'
      : 'Ô hầm không phù hợp. Kiểm tra tầng đỡ, kích thước và nắp hầm.');
    return;
  }
  const id = nextContainerId(planned);
  const container: CargoContainer = {
    id,
    bay,
    row,
    tier,
    zone,
    port: state.selectedPort,
    feet: state.feet,
    half: state.feet === 20 ? half : undefined,
    origin: state.origin,
    weight: state.newWeight,
    shade: id % 4,
  };
  record(state, 'load', `Xếp ${formatNumber(container.weight, 1)} t (${portName(container.port)}) vào ${positionCodeSpaced(container)}`);
  stageCargo(state, [container], true);
  state.selectedId = id;
}

function dischargeOne(state: StowageState, container: CargoContainer): void {
  if (state.lift) return;
  record(state, 'discharge', `Dỡ ${formatNumber(container.weight, 1)} t (${portName(container.port)}) tại ${positionCodeSpaced(container)}`);
  stageDischarge(state, [container]);
}

function shiftOne(state: StowageState, moving: CargoContainer, bay: number, row: number, half: BayHalf = moving.half ?? 'bow', tier?: number): boolean {
  if (state.lift || !isContainerAccessible(state, moving)) return false;
  const remaining = state.containers.filter(c => c.id !== moving.id);
  const destTier = placementTier(remaining, bay, row, moving.zone, moving.feet ?? 40, half);
  if (destTier < 0 || (tier !== undefined && tier !== destTier)) return false;
  const target: CargoContainer = { ...moving, bay, row, half: moving.feet === 20 ? half : undefined, tier: destTier };
  record(
    state,
    'shift',
    `Di chuyển ${formatNumber(moving.weight, 1)} t: ${positionCodeSpaced(moving)} → ${positionCodeSpaced(target)}`,
  );
  state.containers = state.containers.filter((item) => item.id !== moving.id);
  state.containers.push(target);
  state.selectedId = moving.id;
  return true;
}

/** Xếp, dỡ, di chuyển từng container và dỡ theo cảng. */
export const cargoReducers = {
  planClick(state: StowageState, action: PayloadAction<{ bay: number; row: number }>) {
    const { bay, row } = action.payload;

    if (state.mode === 'add') {
      const zone = state.placement === 'hold' ? 'hold' : state.placement === 'deck' ? 'deck' : (hatchClosed(state, bay) ? 'deck' : 'hold');
      loadContainer(state, bay, row, zone);
      return;
    }

    if (state.lift) {
      say(state, 'Chờ cẩu hoàn tất trước khi dỡ hoặc di chuyển.');
      return;
    }
    const top = topOverall(state, bay, row);
    if (top && !isContainerAccessible(state, top) && !state.moveSource) {
      say(state, 'Bay này còn hàng trên nắp hầm. Dỡ hàng trên boong của bay trước.');
      return;
    }
    if (state.mode === 'remove') {
      if (top) dischargeOne(state, top);
      else say(state, 'Ô này không có hàng để dỡ.');
      return;
    }

    // move: lần bấm đầu chọn ô nguồn, lần bấm sau chọn ô đích (cùng vùng hầm/boong).
    if (!state.moveSource) {
      if (top) state.moveSource = { bay, row };
      else say(state, 'Chọn ô có hàng làm ô nguồn.');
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
    if (shiftOne(state, moving, bay, row)) state.moveSource = null;
    else say(state, 'Ô đích không phù hợp. Kiểm tra tầng đỡ, kích thước và sức chứa chồng.');
  },
  /** Xếp container mới vào đỉnh chồng (bay, row, zone) của Bay Plan. */
  loadAt(state: StowageState, action: PayloadAction<{ bay: number; row: number; zone: CargoZone; tier?: number; half?: BayHalf }>) {
    const { bay, row, zone, tier } = action.payload;
    loadContainer(state, bay, row, zone, tier, action.payload.half);
  },
  dischargeContainer(state: StowageState, action: PayloadAction<number>) {
    const container = state.containers.find((item) => item.id === action.payload);
    if (state.lift || !container || !isContainerAccessible(state, container)) return;
    dischargeOne(state, container);
  },
  moveContainer(state: StowageState, action: PayloadAction<{ id: number; bay: number; row: number; half?: BayHalf; tier?: number }>) {
    const moving = state.containers.find((item) => item.id === action.payload.id);
    if (!moving || !isContainerAccessible(state, moving)) return;
    const {bay, row, half, tier} = action.payload;
    if (moving.bay === bay && moving.row === row && (moving.feet !== 20 || !half || (moving.half ?? 'bow') === half)) return;
    if (shiftOne(state, moving, bay, row, half, tier)) state.selectedId = null;
  },
  /** Dỡ toàn bộ hàng của một cảng (mô phỏng tàu cập cảng). */
  dischargePort(state: StowageState, action: PayloadAction<PortId>) {
    if (state.lift) {
      say(state, 'Chờ cẩu hoàn tất trước khi dỡ theo cảng.');
      return;
    }
    const port = action.payload;
    const count = state.containers.filter((item) => item.port === port).length;
    if (count === 0) {
      say(state, `Trên tàu không có hàng dỡ tại ${portName(port)}.`);
      return;
    }
    const rehandled = rehandledFor(state.containers, port).length;
    const remaining = state.containers.filter((item) => item.port !== port);
    const settled = settleStacks(remaining);
    if (!settled) {
      say(state, 'Cần đảo chuyển hai nửa bay trước khi dỡ cảng này.');
      return;
    }
    const label = `Cập cảng ${portName(port)}: dỡ ${count} container${remaining.length || state.lessonId ? '' : ', bơm nước dằn'}`;
    record(state, 'port', rehandled ? `${label}, đảo chuyển ${rehandled} container` : label);
    // Không có hàng nào đè lên thì cẩu dỡ từng container; phải nhấc hàng khác ra rồi xếp lại thì cập nhật một lần.
    if (!rehandled) stageDischarge(state, state.containers.filter((c) => c.port === port), true);
    else {
      state.containers = settled;
      say(state, `${label}.`, `${rehandled} container của cảng khác đè lên, phải nhấc ra rồi xếp lại. Hàng cảng ghé trước nên xếp ở trên.`);
    }
    state.selectedId = null;
    // Chồng nguồn đã đổi hoặc sắp hết hàng nên bỏ lượt di chuyển đang chọn dở.
    state.moveSource = null;
  },
  clearCargo(state: StowageState) {
    leaveReplay(state);
    const aboard = state.containers.length;
    if (!aboard && !state.lift) return;
    const ballast = sailingBallast(state.tankFills);
    const pumped = Math.abs(ballast.ballastFill - state.ballastFill) > 0.005 ? `, bơm nước dằn ${ballastChange(state.ballastFill, ballast.ballastFill)}` : '';
    const label = (aboard ? `Dỡ toàn bộ ${aboard} container` : 'Hủy lượt xếp, tàu chưa có hàng') + pumped;
    record(state, 'discharge', label);
    state.containers = [];
    // Tàu rỗng mà giữ nước dằn của lúc chở hàng thì nổi quá cao, chân vịt không ngập hết.
    Object.assign(state, ballast);
    if (pumped) say(state, `${label} để tàu đủ mớn khi không có hàng.`);
    state.scenarioId = undefined;
    state.lessonId = null;
    dropStaleRefs(state);
  },
  cancelMove(state: StowageState) {
    state.moveSource = null;
  },
};
