import { createSlice, current, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import {
  overlaps,
  occupies,
  type BayHalf,
  PORTS,
  initialStow,
  nextContainerId,
  rowsForBay,
  holdBaseTier,
  holdSlotFits,
  topContainer,
  type CargoContainer,
  type CargoZone,
  type PortId,
} from '../../services/stowage';
import {
  autoStow,
  tierCapacity,
  generateCargo,
  positionCodeSpaced,
  type Booking,
  type StowStrategy,
} from '../../services/autoStow';
import { LESSONS, STANDARD_BOOKINGS } from '../../services/lessons';
import { formatNumber } from '../../utils/math';
import { buildScenario, SCENARIOS, type ScenarioId } from '../../services/scenarios';
import { adjustBallast, type TankLoading } from '../../services/tanks';
import { stowBase } from '../../services/loadingStability';

export type PlanMode = 'add' | 'remove' | 'move';
export type OpKind = 'load' | 'discharge' | 'shift' | 'auto' | 'port' | 'lesson' | 'reset';

export interface OperationRecord {
  id: number;
  kind: OpKind;
  label: string;
}

export interface LastOperation extends OperationRecord {
  /** Danh sách container ngay trước thao tác (để tính trạng thái "trước"). */
  prevContainers: CargoContainer[];
  prevTanks: TankLoading;
  prevDensity: number;
}

export interface StowageState {
  containers: CargoContainer[];
  craneEnabled: boolean;
  speed: 1 | 4 | 16 | 0;
  lift: { queue: CargoContainer[]; index: number; total: number; paused: boolean; kind: 'load' | 'discharge' } | null;
  mode: PlanMode;
  placement: CargoZone | 'auto';
  randomWeight: boolean;
  observing: boolean;
  selectedPort: PortId;
  newWeight: number;
  feet: 20 | 40;
  origin: string;
  moveSource: { bay: number; row: number } | null;
  ballastFill: number;
  tankFills?: Record<string, number>;
  scenarioId?: ScenarioId;
  density: number;
  hatchOpen: boolean;
  /** Container đang chọn trên Bay Plan. */
  selectedId: number | null;
  lastOp: LastOperation | null;
  log: OperationRecord[];
  opCounter: number;
  lessonId: string | null;
  bookings: Booking[];
  strategy: StowStrategy;
  cargoSeed: number;
  /** Lịch sử danh sách container để hoàn tác từng thao tác. */
  history: Pick<StowageState, 'containers'|'ballastFill'|'tankFills'|'density'|'scenarioId'|'lessonId'|'hatchOpen'|'selectedId'|'bookings'|'strategy'|'cargoSeed'>[];
  berthDepth: number;
  colorBy: 'port' | 'weight';
  notice: string | null;
  /** Bay đang được ghim để xem trực tiếp trên mô hình 3D. */
  focusedBay: number | null;
}

const initialState: StowageState = {
  containers: initialStow(11),
  craneEnabled: true, speed: 1, lift: null,
  mode: 'add', placement: 'auto', randomWeight: false, observing: false,
  selectedPort: 'danang',
  newWeight: 14,
  feet: 40,
  origin: "Cát Lái",
  moveSource: null,
  ballastFill: 0.55,
  density: 1.025,
  hatchOpen: true,
  selectedId: null,
  lastOp: null,
  log: [],
  opCounter: 0,
  lessonId: null,
  bookings: STANDARD_BOOKINGS,
  strategy: 'port-tier',
  cargoSeed: 7,
  history: [],
  berthDepth: 11,
  colorBy: 'port',
  notice: null,
  focusedBay: null,
};

const MAX_LOG = 40;

export function placementTier(items: CargoContainer[], bay: number, row: number, zone: CargoZone,
  feet: 20 | 40, half: BayHalf): number {
  const [start, end] = rowsForBay(bay, zone);
  if (row < start || row > end) return -1;
  if (zone === 'hold' && items.some(c => c.bay === bay && c.zone === 'deck')) return -1;
  // Trong hầm, chồng hàng bắt đầu ở tầng đáy lọt vỏ tàu (có thể cao hơn 02 ở hai đầu tàu).
  const footprint = feet === 20 ? half : undefined;
  const base = zone === 'hold' ? holdBaseTier(bay, row, footprint) : 0;
  if (base < 0) return -1;
  const top = topContainer(items, bay, row, zone, half);
  const tier = top ? top.tier + 1 : base;
  if (tier >= tierCapacity(bay, zone)) return -1;
  if (zone === 'hold' && !holdSlotFits(bay, row, tier, footprint)) return -1;
  if (feet === 20 && top && top.feet !== 20) return -1;
  if (feet === 40) {
    const otherHalf = half === 'bow' ? 'stern' : 'bow';
    const otherTop = topContainer(items, bay, row, zone, otherHalf);
    if (tier !== (otherTop ? otherTop.tier + 1 : base)) return -1;
    // 40 ft chỉ được đặt khi cả hai điểm đỡ cùng tầng đều hợp lệ (trừ khi tựa đáy hầm).
    const supportTier = tier - 1;
    if (supportTier >= base) {
      const support = items.filter(c => c.bay === bay && c.row === row && c.zone === zone && c.tier === supportTier);
      const bow = support.find(c => occupies(c, 'bow'));
      const stern = support.find(c => occupies(c, 'stern'));
      if (!bow || !stern || (bow.feet === 20) !== (stern.feet === 20)) return -1;
    }
  }
  return tier;
}

export function canStack(state: StowageState, bay: number, row: number, zone: CargoZone, half?: BayHalf) {
  const valid = (side: BayHalf) => placementTier(state.containers, bay, row, zone, state.feet, side) >= 0;
  return half ? valid(half) : valid('bow') || (state.feet === 20 && valid('stern'));
}

function topOverall(state: StowageState, bay: number, row: number): CargoContainer | null {
  const deckTop = topContainer(state.containers, bay, row, 'deck');
  const holdTop = topContainer(state.containers, bay, row, 'hold');
  return state.hatchOpen ? (holdTop ?? deckTop) : (deckTop ?? holdTop);
}

/** Container có thể nhấc ra: trên cùng chồng của nó; hàng trong hầm thì không còn hàng boong phía trên. */
function isAccessible(state: StowageState, container: CargoContainer): boolean {
  return !state.containers.some(c => c.bay === container.bay && (
    (container.zone === 'hold' && c.zone === 'deck') ||
    (c.zone === container.zone && c.row === container.row && c.tier > container.tier && overlaps(c, container))
  ));
}

/** Ghi nhận thao tác: lưu ảnh chụp danh sách container trước khi thay đổi. */
function record(state: StowageState, kind: OpKind, label: string): void {
  if (kind !== "load") state.lift = null;
  state.opCounter += 1;
  const entry: OperationRecord = { id: state.opCounter, kind, label };
  state.lastOp = { ...entry, prevContainers: current(state).containers, prevTanks: state.tankFills ?? state.ballastFill, prevDensity: state.density };
  const snapshot = current(state);
  const previous = snapshot.lift ? [...snapshot.containers, ...snapshot.lift.queue] : snapshot.containers;
  const {ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,strategy,cargoSeed} = snapshot;
  state.history = [...state.history, {containers:previous,ballastFill,tankFills,density,scenarioId,lessonId,hatchOpen,selectedId,bookings,strategy,cargoSeed}].slice(-20);
  if (kind === 'auto' || kind === 'reset') state.scenarioId = undefined;
  state.log = [entry, ...state.log].slice(0, MAX_LOG);
}

function portName(port: PortId): string {
  return PORTS.find((p) => p.id === port)?.name ?? port;
}

function stageCargo(state: StowageState, cargo: CargoContainer[], append = false, animate = state.craneEnabled) {
  if (!append) state.containers = [];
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
    || a.bay - b.bay || a.tier - b.tier || a.row - b.row);
  state.lift = {queue, index: 0, total: queue.length, paused: false, kind: 'load'};
}

function finishLift(state: StowageState) {
  if (!state.lift) return;
  const {queue, kind} = state.lift;
  if (queue.length) {
    const ids = new Set(queue.map((item) => item.id));
    if (kind === 'discharge') state.containers = state.containers.filter((item) => !ids.has(item.id));
    else state.containers.push(...queue);
  }
  state.lift = null;
}

function loadContainer(state: StowageState, bay: number, row: number, zone: CargoZone, exactTier?: number, requestedHalf?: BayHalf): void {
  const planned = state.lift ? [...state.containers, ...state.lift.queue] : state.containers;
  const bow = placementTier(planned, bay, row, zone, state.feet, 'bow');
  const stern = placementTier(planned, bay, row, zone, state.feet, 'stern');
  const half = requestedHalf ?? (bow < 0 || (stern >= 0 && stern < bow) ? 'stern' : 'bow');
  const tier = half === 'bow' ? bow : stern;
  if (tier < 0 || (exactTier !== undefined && tier !== exactTier)) {
    state.notice = zone === 'deck'
      ? 'Ô boong không phù hợp. Kiểm tra tầng đỡ, kích thước và sức chứa chồng.'
      : 'Ô hầm không phù hợp. Kiểm tra tầng đỡ, kích thước và nắp hầm.';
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

function stageDischarge(state: StowageState, cargo: CargoContainer[]): void {
  if (!cargo.length || !state.craneEnabled || !state.speed) {
    const ids = new Set(cargo.map((item) => item.id));
    state.containers = state.containers.filter((item) => !ids.has(item.id));
    return;
  }
  const queue = [...cargo].sort((a, b) => b.tier - a.tier);
  state.lift = { queue, index: 0, total: queue.length, paused: false, kind: 'discharge' };
}

function dischargeOne(state: StowageState, container: CargoContainer): void {
  if (state.lift) return;
  record(state, 'discharge', `Dỡ ${formatNumber(container.weight, 1)} t (${portName(container.port)}) tại ${positionCodeSpaced(container)}`);
  stageDischarge(state, [container]);
  if (!state.lift && state.selectedId === container.id) state.selectedId = null;
}

function shiftOne(state: StowageState, moving: CargoContainer, bay: number, row: number, half: BayHalf = moving.half ?? 'bow', tier?: number): boolean {
  if (state.lift || !isAccessible(state, moving)) return false;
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

const stowageSlice = createSlice({
  name: 'stowage',
  initialState,
  reducers: {
    enableCrane(state, action: PayloadAction<boolean>) {
      state.craneEnabled = action.payload;
      if (!action.payload) finishLift(state);
    },
    setCraneSpeed(state, action: PayloadAction<StowageState['speed']>) {
      state.speed = action.payload;
      if (!state.speed) finishLift(state);
    },
    completeCrane(state) { finishLift(state); },
    pauseCrane(state) {
      if (state.lift) state.lift.paused = !state.lift.paused;
    },
    landCargo(state) {
      const lift = state.lift;
      if (!lift || lift.paused || !lift.queue.length) return;
      const [item] = lift.queue.splice(0, 1);
      if (lift.kind === 'discharge') state.containers = state.containers.filter((c) => c.id !== item.id);
      else state.containers.push(item);
      lift.index = lift.total - lift.queue.length;
      if (!lift.queue.length) state.lift = null;
    },
    landCargoAt(state, action: PayloadAction<number>) {
      const lift = state.lift;
      if (!lift || lift.paused) return;
      const index = lift.queue.findIndex((item) => item.id === action.payload);
      if (index < 0) return;
      const [item] = lift.queue.splice(index, 1);
      if (lift.kind === 'discharge') state.containers = state.containers.filter((c) => c.id !== item.id);
      else state.containers.push(item);
      lift.index = lift.total - lift.queue.length;
      if (!lift.queue.length) state.lift = null;
    },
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
      state.ballastFill = Math.min(Math.max(action.payload, 0), 1);
      if (state.tankFills) state.tankFills = adjustBallast(state.tankFills, state.ballastFill);
    },
    setDensity(state, action: PayloadAction<number>) {
      state.density = action.payload;
    },
    setHatchOpen(state, action: PayloadAction<boolean>) {
      if (state.lift) return;
      state.hatchOpen = action.payload;
      state.moveSource = null;
    },
    selectContainer(state, action: PayloadAction<number | null>) {
      state.selectedId = action.payload;
    },
    planClick(state, action: PayloadAction<{ bay: number; row: number }>) {
      const { bay, row } = action.payload;

      if (state.mode === 'add') {
        const zone = state.placement === 'hold' ? 'hold' : state.placement === 'deck' ? 'deck' : (state.hatchOpen ? 'hold' : 'deck');
        loadContainer(state, bay, row, zone);
        return;
      }

      if (state.lift) return;
      if (state.mode === 'remove') {
        const top = topOverall(state, bay, row);
        if (top && isAccessible(state, top)) dischargeOne(state, top);
        return;
      }

      // move: lần bấm đầu chọn ô nguồn, lần bấm sau chọn ô đích (cùng vùng hầm/boong).
      if (!state.moveSource) {
        if (topOverall(state, bay, row)) state.moveSource = { bay, row };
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
    },
    /** Xếp container mới vào đỉnh chồng (bay, row, zone) của Bay Plan. */
    loadAt(state, action: PayloadAction<{ bay: number; row: number; zone: CargoZone; tier?: number; half?: BayHalf }>) {
      const { bay, row, zone, tier } = action.payload;
      loadContainer(state, bay, row, zone, tier, action.payload.half);
    },
    dischargeContainer(state, action: PayloadAction<number>) {
      const container = state.containers.find((item) => item.id === action.payload);
      if (state.lift || !container || !isAccessible(state, container)) return;
      dischargeOne(state, container);
    },
    moveContainer(state, action: PayloadAction<{ id: number; bay: number; row: number; half?: BayHalf; tier?: number }>) {
      const moving = state.containers.find((item) => item.id === action.payload.id);
      if (!moving || !isAccessible(state, moving)) return;
      const {bay, row, half, tier} = action.payload;
      if (moving.bay === bay && moving.row === row && (moving.feet !== 20 || !half || (moving.half ?? 'bow') === half)) return;
      if (shiftOne(state, moving, bay, row, half, tier)) state.selectedId = null;
    },
    /** Dỡ toàn bộ hàng của một cảng (mô phỏng tàu cập cảng). */
    dischargePort(state, action: PayloadAction<PortId>) {
      const port = action.payload;
      const count = state.containers.filter((item) => item.port === port).length;
      if (count === 0) return;
      if (state.lift) {
        state.notice = 'Chờ cẩu hoàn tất trước khi dỡ theo cảng.';
        return;
      }
      const remaining = state.containers.filter((item) => item.port !== port);
      // Hàng còn lại "rơi" xuống lấp chỗ trống trong chồng (sau khi dỡ, hàng cảng khác được xếp lại tại chỗ).
      const settled: CargoContainer[] = [];
      const keyOf = (c: CargoContainer) => `${c.bay}:${c.row}:${c.zone}`;
      const groups = new Map<string, CargoContainer[]>();
      for (const c of remaining) {
        const list = groups.get(keyOf(c)) ?? [];
        list.push(c);
        groups.set(keyOf(c), list);
      }
      for (const list of groups.values()) {
        const heights = {bow: 0, stern: 0};
        for (const c of list.sort((a,b) => a.tier - b.tier)) {
          const half = c.half ?? 'bow';
          if (c.feet === 20) settled.push({...c, tier: heights[half]++});
          else {
            if (heights.bow !== heights.stern) {
              state.notice = 'Cần đảo chuyển hai nửa bay trước khi dỡ cảng này.';
              return;
            }
            settled.push({...c, tier: heights.bow});
            heights.bow++;
            heights.stern++;
          }
        }
      }
      record(state, 'port', `Cập cảng ${portName(port)}: dỡ ${count} container`);
      state.containers = settled;
      state.selectedId = null;
    },
    setBookings(state, action: PayloadAction<Booking[]>) {
      state.bookings = action.payload;
    },
    setStrategy(state, action: PayloadAction<StowStrategy>) {
      state.strategy = action.payload;
    },
    setCargoSeed(state, action: PayloadAction<number>) {
      state.cargoSeed = action.payload;
    },
    /** Xếp toàn bộ danh sách hàng tự động (thay thế hàng hiện có). */
    runAutoStow(state, action: PayloadAction<{ targetLcg?: number } | undefined>) {
      const items = generateCargo(state.bookings, state.cargoSeed);
      const result = autoStow(items, {
        strategy: state.strategy,
        ...stowBase(state.tankFills ?? state.ballastFill),
        ...(action.payload ?? {}),
      });
      record(
        state,
        'auto',
        `Xếp tự động ${result.containers.length} FEU${result.unplaced ? ` (${result.unplaced} không đủ chỗ)` : ''}`,
      );
      stageCargo(state, result.containers);
      state.selectedId = null;
      state.moveSource = null;
      state.lessonId = null;
    },
    applyScenario(state, action: PayloadAction<{id: ScenarioId; animate: boolean}>) {
      if (state.lift) {
        state.notice = 'Hoàn thành lượt cẩu hiện tại trước khi nạp kịch bản.';
        return;
      }
      const scenario = SCENARIOS.find(s => s.id === action.payload.id);
      if (!scenario) return;
      const setup = buildScenario(scenario.id);
      record(state, 'lesson', scenario.title);
      state.tankFills = setup.tankFills;
      state.ballastFill = setup.ballastFill;
      state.density = setup.density;
      state.scenarioId = scenario.id;
      state.lessonId = null;
      state.selectedId = null;
      state.moveSource = null;
      state.hatchOpen = true;
      stageCargo(state, setup.containers, false, action.payload.animate);
      state.notice = (state.lift ? 'Đang xếp ' : 'Đã nạp ') + setup.containers.length + ' container · ' + scenario.title;
    },
    applyLesson(state, action: PayloadAction<string | {id:string; animate:boolean}>) {
      if (state.lift) {
        state.notice = 'Chờ cẩu hoàn tất trước khi đổi bài.';
        return;
      }
      const {id,animate} = typeof action.payload === 'string' ? {id:action.payload,animate:state.craneEnabled} : action.payload;
      const lesson = LESSONS.find(item => item.id === id);
      if (!lesson) return;
      const setup = lesson.build();
      record(state, 'lesson', lesson.title);
      state.hatchOpen = true;
      stageCargo(state, setup.containers, false, animate);
      state.notice = (state.lift ? 'Đang xếp ' : 'Đã nạp ') + setup.containers.length + ' container · ' + lesson.title;
      state.ballastFill = setup.ballastFill;
      state.density = setup.density;
      state.tankFills = undefined;
      state.scenarioId = undefined;
      state.lessonId = lesson.id;
      state.bookings = STANDARD_BOOKINGS.map(b => ({ ...b, count: setup.containers.filter(c => c.port === b.port).length }));
      state.strategy = lesson.id === 'heavy-top' ? 'heavy-top' : lesson.id === 'trim' ? 'weight' : lesson.id === 'voyage' ? 'port-bay' : 'port-tier';
      state.cargoSeed = ({ list: 33, trim: 44, 'free-surface': 55, voyage: 66 } as Record<string, number>)[lesson.id] ?? 21;
      state.selectedId = id === 'bay-plan' ? setup.containers[0].id : null;
      state.moveSource = null;
    },
    clearCargo(state) {
      state.lift = null;
      if (state.containers.length === 0) return;
      record(state, 'discharge', `Dỡ toàn bộ ${state.containers.length} FEU`);
      state.containers = [];
      state.scenarioId = undefined;
      state.selectedId = null;
    },
    cancelMove(state) {
      state.moveSource = null;
    },
    resetStow(state) {
      record(state, 'reset', 'Khôi phục kế hoạch xếp hàng mẫu');
      state.containers = initialStow(11);
      state.tankFills = undefined;
      state.scenarioId = undefined;
      state.ballastFill = initialState.ballastFill;
      state.density = initialState.density;
      state.selectedId = null;
      state.moveSource = null;
      state.lessonId = null;
      state.hatchOpen = true;
    },
    undo(state) {
      const previous = state.history.pop();
      if (!previous) {
        state.notice = 'Không còn thao tác để hoàn tác.';
        return;
      }
      Object.assign(state, previous);
      state.lift = null;
      state.moveSource = null;
      state.lastOp = null;
      state.notice = 'Đã hoàn tác thao tác trước.';
    },
    loadPlan(state, action: PayloadAction<{ containers: CargoContainer[]; ballastFill?: number; tankFills?: Record<string, number>; density?: number }>) {
      record(state, 'reset', 'Mở phương án đã lưu');
      state.containers = action.payload.containers;
      state.tankFills = action.payload.tankFills;
      state.scenarioId = undefined;
      if (typeof action.payload.ballastFill === 'number') state.ballastFill = Math.min(Math.max(action.payload.ballastFill, 0), 1);
      if (typeof action.payload.density === 'number') state.density = action.payload.density;
      state.lift = null;
      state.selectedId = null;
      state.moveSource = null;
      state.lessonId = null;
      state.notice = `Đã mở phương án (${action.payload.containers.length} FEU).`;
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
    setFocusedBay(state, action: PayloadAction<number | null>) {
      state.focusedBay = action.payload;
    },
  },
});

export const {
  enableCrane, setCraneSpeed, pauseCrane, completeCrane, landCargo, landCargoAt,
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
  setStrategy,
  setCargoSeed,
  runAutoStow,
  applyLesson, applyScenario,
  clearCargo,
  cancelMove,
  resetStow,
  undo,
  loadPlan,
  setBerthDepth,
  setColorBy,
  setNotice,
  setFocusedBay,
} = stowageSlice.actions;

export const selectStowage = (state: RootState): StowageState => state.stowage;

export { isAccessible as isContainerAccessible };

export default stowageSlice.reducer;
