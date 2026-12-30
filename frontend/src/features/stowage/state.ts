import type { CargoContainer, CargoZone } from '../../services/stowage';
import type { Booking } from '../../services/autoStow';
import type { LastOperation, LogKind, OperationRecord } from '../../services/operations';
import { STANDARD_BOOKINGS } from '../../services/lessons';
import { HOME_PORT } from '../../services/route';
import type { PortChoice } from '../../services/portOrder';
import { buildScenario, type ScenarioId } from '../../services/scenarios';
import { ballastFraction, CONSUMABLE_FILL, TANKS, type TankLoading } from '../../services/tanks';
import type { CRANE_SPEEDS } from '../../services/cranePace';
import { BERTH_DEPTH } from '../../services/shipConstants';

/** Thông báo ngắn ở cuối màn hình. `warning`: phần cần người dùng chú ý, hiện lâu hơn. */
export interface Notice {
  text: string;
  warning?: string;
}

export type PlanMode = 'add' | 'remove' | 'move';
/** Hàng, két và nước tại một thời điểm. */
export interface LoadSnapshot {
  containers: CargoContainer[];
  tanks: TankLoading;
  density: number;
}

/** Thao tác mới nhất cần ghi vào nhật ký, gồm cả chỉnh nước dằn, đổi tỷ trọng và hoàn tác. */
export interface LoggedOperation {
  id: number;
  kind: LogKind;
  label: string;
  before: LoadSnapshot;
  /** Lượt cẩu của thao tác trước bị thao tác này cắt ngang tại đâu. */
  cut?: string;
}

/**
 * Lượt cẩu đang chạy hoặc đang xem lại. `done` nối với `queue` là toàn bộ lượt theo thứ tự làm, nên tua chỉ là
 * dời ranh giới giữa hai danh sách: ở mọi vị trí, container nào cũng có chỗ đỡ.
 */
export interface Lift {
  /** Đã làm xong, theo đúng thứ tự cẩu đặt. */
  done: CargoContainer[];
  /** Còn phải làm. */
  queue: CargoContainer[];
  total: number;
  paused: boolean;
  kind: 'load' | 'discharge';
  /** Xếp hoặc dỡ cả loạt: vẫn từng container, nhưng cẩu và xe chạy nhanh hơn. */
  bulk?: boolean;
  /** Đang tua để xem. Chưa cho sửa hàng, vì hàng trên tàu là của lúc trước chứ không phải kết quả thao tác. */
  viewing?: boolean;
  /** Tăng mỗi lần tua, để hai cẩu buông việc đang làm dở. */
  epoch: number;
}

/** Lượt cẩu vừa làm xong, giữ lại để tua về xem. Mất khi hàng đổi vì một thao tác khác. */
export interface PastRun {
  order: CargoContainer[];
  kind: Lift['kind'];
  bulk?: boolean;
  epoch: number;
  /** Két lúc đầu lượt, khi lượt này kết thúc bằng việc bơm nước dằn. */
  tanks?: Pick<StowageState, 'ballastFill' | 'tankFills'>;
}

/** Nhịp cẩu so với thật; 0 là làm xong ngay. */
export type CraneSpeed = typeof CRANE_SPEEDS[number] | 0;

export interface StowageState {
  containers: CargoContainer[];
  speed: CraneSpeed;
  lift: Lift | null;
  lastRun: PastRun | null;
  mode: PlanMode;
  placement: CargoZone | 'auto';
  randomWeight: boolean;
  observing: boolean;
  selectedPort: PortChoice;
  newWeight: number;
  feet: 20 | 40;
  /** Cảng tàu đang cập, cũng là cảng xếp của mọi container cẩu đưa lên từ lúc này. */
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
  logOp: LoggedOperation | null;
  log: OperationRecord[];
  opCounter: number;
  lessonId: string | null;
  bookings: Booking[];
  cargoSeed: number;
  /** Trạng thái trước từng thao tác, để hoàn tác. Chỉnh nước dằn hoặc tỷ trọng thì chỉ lưu két và nước. */
  history: (Pick<StowageState, 'ballastFill'|'tankFills'|'density'>
    & Partial<Pick<StowageState, 'containers'|'scenarioId'|'lessonId'|'hatchOpen'|'selectedId'|'bookings'|'cargoSeed'|'origin'>>
    & { label: string })[];
  /** Lần chỉnh nước gần nhất. Kéo thanh trượt sinh nhiều bước nhỏ, gộp thành một lần hoàn tác. */
  lastEdit: 'ballast' | 'density' | null;
  berthDepth: number;
  /** Bơm nước dằn tới mức nào khi dỡ hết hàng. */
  emptyBallast: EmptyBallast;
  colorBy: 'port' | 'weight';
  notice: Notice | null;
  /** Sơ đồ bay chỉ vẽ ô có hàng. Chỉ người dùng bật hoặc tắt; xếp, dỡ và nạp phương án không đổi mục này. */
  compactPlan: boolean;
  /** Bay đang được ghim để xem trực tiếp trên mô hình 3D. */
  focusedBay: number | null;
}

// Dùng cùng cấu hình két với kịch bản tàu chạy dằn; không bơm mặc định
// theo thứ tự từ lái lên mũi, vì điều đó gây chúi lái lớn khi tàu không hàng.
export const defaultBallast = buildScenario('ballast');
/**
 * Các két để trống khi tàu không hàng. Đây là cách bơm ít nước nhất mà vẫn đạt mọi mục kiểm tra, cả ở nước ngọt, tìm được
 * khi thử hết các cách bơm đầy hoặc để trống từng cặp két. Ít nhiên liệu thì đuôi tàu nhẹ nên phải dằn nhiều hơn chân vịt
 * mới ngập hết. Các két khác bơm đầy, không có mặt thoáng.
 */
const EMPTY_AT_SEA = {
  fullFuel: ['aftpeak', 'forepeak', 'db3', 'sb-p1', 'sb-s1', 'wing-p', 'wing-s'],
  lowFuel: ['aftpeak', 'forepeak', 'db2', 'sb-p1', 'sb-s1'],
};

/** Bơm mức nước dằn ít nhất cho tàu chạy không hàng; nhiên liệu, dầu và nước ngọt giữ nguyên. */
export function sailingBallast(fills?: Record<string, number>): { tankFills: Record<string, number>; ballastFill: number } {
  const lowFuel = (fills?.['fo-p'] ?? CONSUMABLE_FILL['fo-p']) < defaultBallast.tankFills['fo-p'];
  const empty = lowFuel ? EMPTY_AT_SEA.lowFuel : EMPTY_AT_SEA.fullFuel;
  const tankFills = { ...fills };
  for (const { id, group } of TANKS) if (group === 'Nước dằn') tankFills[id] = Number(!empty.includes(id));
  return { tankFills, ballastFill: ballastFraction(tankFills) };
}

/** Nước dằn của tàu không hàng: nằm cầu thì chỉ cần cân bằng, ra biển thì chân vịt phải ngập hết. */
export type EmptyBallast = 'berth' | 'sea';
/**
 * Mức ít nước nhất để tàu không hàng nằm cầu vẫn thẳng, chúi lái không quá 1,5% L và mômen uốn còn xa giới hạn; các két
 * dùng đến đều bơm đầy nên không có mặt thoáng. Còn nhiều nhiên liệu ở lái thì phải dằn thêm phía mũi.
 */
const BERTH_TANKS = { heavyStern: ['db1', 'wing-p', 'wing-s'], lightStern: ['db2'] };
const HEAVY_STERN_FUEL = 0.5;

export function emptyShipBallast(mode: EmptyBallast, fills?: Record<string, number>): ReturnType<typeof sailingBallast> {
  if (mode === 'sea') return sailingBallast(fills);
  const heavy = (fills?.['fo-p'] ?? CONSUMABLE_FILL['fo-p']) > HEAVY_STERN_FUEL;
  const full = heavy ? BERTH_TANKS.heavyStern : BERTH_TANKS.lightStern;
  const tankFills = { ...fills };
  for (const { id, group } of TANKS) if (group === 'Nước dằn') tankFills[id] = Number(full.includes(id));
  return { tankFills, ballastFill: ballastFraction(tankFills) };
}

/** Số hỏng (NaN, vô cực) thì giữ giá trị cũ; số ngoài khoảng thì đưa về giới hạn gần nhất. */
export const finiteIn = (value: number, min: number, max: number, old: number): number =>
  Number.isFinite(value) ? Math.min(Math.max(value, min), max) : old;

export function say(state: StowageState, text: string, warning?: string): void {
  state.notice = warning ? { text, warning } : { text };
}

/** Bỏ lựa chọn trỏ tới hàng không còn trên tàu và không chờ cẩu. Id có thể cấp lại nên không được giữ lựa chọn cũ. */
export function dropStaleRefs(state: StowageState): void {
  const { selectedId, moveSource, containers } = state;
  if (selectedId !== null && !containers.some((c) => c.id === selectedId) && !state.lift?.queue.some((c) => c.id === selectedId)) {
    state.selectedId = null;
  }
  if (moveSource && !containers.some((c) => c.bay === moveSource.bay && c.row === moveSource.row)) state.moveSource = null;
}

export const initialState: StowageState = {
  containers: defaultBallast.containers,
  speed: 1, lift: null, lastRun: null,
  mode: 'add', placement: 'auto', randomWeight: false, observing: false,
  selectedPort: 'auto',
  newWeight: 14,
  feet: 40,
  origin: HOME_PORT,
  moveSource: null,
  ballastFill: defaultBallast.ballastFill,
  tankFills: defaultBallast.tankFills,
  density: 1.025,
  hatchOpen: true,
  selectedId: null,
  lastOp: null,
  logOp: null,
  log: [],
  opCounter: 0,
  lessonId: null,
  bookings: STANDARD_BOOKINGS,
  cargoSeed: 7,
  history: [],
  lastEdit: null,
  berthDepth: BERTH_DEPTH,
  emptyBallast: 'sea',
  colorBy: 'port',
  notice: null,
  compactPlan: false,
  focusedBay: null,
};
