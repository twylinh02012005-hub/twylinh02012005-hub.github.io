import { isFields, isPlanData, type PlanData } from '../../services/planData';
import { PORTS } from '../../services/stowage';
import type { Booking } from '../../services/autoStow';
import { afterLift, cargoAfterLoading } from './rules';
import type { EmptyBallast, StowageState } from './state';

/** Phần đang làm dở, giữ lại khi tải lại trang. */
export interface SessionWork extends PlanData {
  berthDepth?: number;
  /** Tên khác `emptyBallast` để bỏ mức Nằm cầu do bản cũ tự đặt, không phải do người dùng chọn. */
  emptyLevel?: EmptyBallast;
  scenarioId?: string;
  lessonId?: string | null;
  bookings?: Booking[];
  cargoSeed?: number;
}

/** sessionStorage: tải lại trang thì còn, đóng trang rồi mở lại thì bắt đầu với tàu chưa có hàng. */
const SESSION_KEY = 'tinh-on-dinh-session';
let discarded = false;

const isBooking = (value: unknown): value is Booking => isFields(value)
  && PORTS.some((item) => item.id === value.port)
  && [value.count, value.minWeight, value.maxWeight].every((n) => typeof n === 'number' && Number.isFinite(n));

export function readSession(): SessionWork | null {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    if (!isPlanData(parsed)) return null;
    const { berthDepth, emptyLevel, scenarioId, lessonId, bookings, cargoSeed } = parsed as PlanData & Record<string, unknown>;
    const { containers, ballastFill, tankFills, density, origin } = parsed;
    return {
      containers, ballastFill, tankFills, density, origin,
      berthDepth: typeof berthDepth === 'number' ? berthDepth : undefined,
      emptyLevel: emptyLevel === 'sea' || emptyLevel === 'berth' ? emptyLevel : undefined,
      scenarioId: typeof scenarioId === 'string' ? scenarioId : undefined,
      lessonId: typeof lessonId === 'string' ? lessonId : null,
      bookings: Array.isArray(bookings) && bookings.every(isBooking) ? bookings : undefined,
      cargoSeed: typeof cargoSeed === 'number' ? cargoSeed : undefined,
    };
  } catch {
    return null;
  }
}

export function writeSession(state: StowageState): void {
  if (discarded) return;
  const { ballastFill, density, berthDepth, emptyBallast, scenarioId, lessonId, bookings, cargoSeed, origin } = state;
  // Đang tua lại thì lưu kết quả của cả lượt, không lưu chỗ đang xem.
  const end = state.lift?.viewing ? afterLift(state) : null;
  const tankFills = end && typeof end.tanks === 'object' ? end.tanks : state.tankFills;
  const work: SessionWork = {
    containers: end?.containers ?? cargoAfterLoading(state), ballastFill, tankFills, density, berthDepth, emptyLevel: emptyBallast, scenarioId, lessonId, bookings, cargoSeed, origin,
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(work));
  } catch {
    // Trình duyệt chặn lưu: tải lại trang sẽ bắt đầu với tàu chưa có hàng.
  }
}

/** Bỏ phần đang làm dở để lần tải sau bắt đầu với tàu chưa có hàng. */
export function discardSession(): void {
  discarded = true;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Không đọc được bộ nhớ thì cũng không có gì để bỏ.
  }
}
