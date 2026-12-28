import type { CargoContainer, CargoZone, PortId } from '../../services/stowage';
import type { Booking } from '../../services/autoStow';
import { STANDARD_BOOKINGS } from '../../services/lessons';
import { buildScenario, HOME_PORT, type ScenarioId } from '../../services/scenarios';
import type { TankLoading } from '../../services/tanks';
import { BERTH_DEPTH } from '../../services/shipConstants';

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
  speed: 1 | 4 | 16 | 0;
  lift: { queue: CargoContainer[]; index: number; total: number; paused: boolean; kind: 'load' | 'discharge';
    /** Xếp hoặc dỡ cả loạt: vẫn từng container, nhưng cẩu và xe chạy nhanh hơn. */
    bulk?: boolean } | null;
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
  cargoSeed: number;
  /** Trạng thái trước từng thao tác, để hoàn tác. Chỉnh nước dằn hoặc tỷ trọng thì chỉ lưu két và nước. */
  history: (Pick<StowageState, 'ballastFill'|'tankFills'|'density'>
    & Partial<Pick<StowageState, 'containers'|'scenarioId'|'lessonId'|'hatchOpen'|'selectedId'|'bookings'|'cargoSeed'>>)[];
  /** Lần chỉnh nước gần nhất. Kéo thanh trượt sinh nhiều bước nhỏ, gộp thành một lần hoàn tác. */
  lastEdit: 'ballast' | 'density' | null;
  berthDepth: number;
  colorBy: 'port' | 'weight';
  notice: string | null;
  /** Sơ đồ bay chỉ vẽ ô có hàng. Chỉ người dùng bật hoặc tắt; xếp, dỡ và nạp phương án không đổi mục này. */
  compactPlan: boolean;
  /** Bay đang được ghim để xem trực tiếp trên mô hình 3D. */
  focusedBay: number | null;
}

// Dùng cùng cấu hình két với kịch bản tàu chạy dằn; không bơm mặc định
// theo thứ tự từ lái lên mũi, vì điều đó gây chúi lái lớn khi tàu không hàng.
export const defaultBallast = buildScenario('ballast');
export const initialState: StowageState = {
  containers: defaultBallast.containers,
  speed: 1, lift: null,
  mode: 'add', placement: 'auto', randomWeight: false, observing: false,
  selectedPort: 'danang',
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
  log: [],
  opCounter: 0,
  lessonId: null,
  bookings: STANDARD_BOOKINGS,
  cargoSeed: 7,
  history: [],
  lastEdit: null,
  berthDepth: BERTH_DEPTH,
  colorBy: 'port',
  notice: null,
  compactPlan: false,
  focusedBay: null,
};
