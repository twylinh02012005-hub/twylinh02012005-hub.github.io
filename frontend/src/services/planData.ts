import { DENSITY_RANGE } from './shipConstants';
import { BAY_CENTERS, MAX_DECK_TIERS, MAX_HOLD_TIERS, occupies, PORTS, ROWS, type CargoContainer } from './stowage';
import { TANKS } from './tanks';

type Fields = Record<string, unknown>;

/** Hàng, két và nước của một phương án, đủ để dựng lại trạng thái tải. */
export interface PlanData {
  containers: CargoContainer[];
  ballastFill: number;
  tankFills?: Record<string, number>;
  density: number;
  /** Cảng tàu đang cập. */
  origin?: string;
}

export const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isIndex = (value: unknown, size: number) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < size;

function isContainer(value: unknown): value is CargoContainer {
  if (!isFields(value)) return false;
  const { id, bay, row, tier, zone, port, weight, shade, feet, half, origin } = value;
  return isNumber(id)
    && isIndex(bay, BAY_CENTERS.length)
    && isIndex(row, ROWS)
    && (zone === 'deck' || zone === 'hold')
    && isIndex(tier, zone === 'deck' ? MAX_DECK_TIERS : MAX_HOLD_TIERS)
    && PORTS.some((item) => item.id === port)
    && isNumber(weight) && weight > 0
    && isIndex(shade, Infinity)
    && (feet === undefined || feet === 20 || feet === 40)
    && (half === undefined || half === 'bow' || half === 'stern')
    && (origin === undefined || typeof origin === 'string');
}

const isFill = (value: unknown) => isNumber(value) && value >= 0 && value <= 1;
const isTankFills = (value: unknown) => isFields(value)
  && Object.entries(value).every(([id, fill]) => TANKS.some((tank) => tank.id === id) && isFill(fill));

/** Mỗi nửa ô chỉ chứa một container. */
function distinctSlots(containers: CargoContainer[]): boolean {
  const taken = containers.flatMap((c) => (['bow', 'stern'] as const).filter((half) => occupies(c, half))
    .map((half) => [c.zone, c.bay, c.row, c.tier, half].join()));
  return new Set(taken).size === taken.length;
}

/**
 * Dữ liệu đọc từ bộ nhớ trình duyệt có thể hỏng hoặc bị sửa tay. Một giá trị sai kiểu đủ làm
 * cả trang không vẽ được, nên chỉ nhận phương án đúng mọi trường.
 */
export function isPlanData(value: unknown): value is PlanData {
  if (!isFields(value)) return false;
  const { containers, ballastFill, tankFills, density, origin } = value;
  return Array.isArray(containers)
    && containers.every(isContainer)
    && new Set(containers.map((c) => c.id)).size === containers.length
    && distinctSlots(containers)
    && isFill(ballastFill)
    && isNumber(density) && density >= DENSITY_RANGE.min && density <= DENSITY_RANGE.max
    && (tankFills === undefined || isTankFills(tankFills))
    && (origin === undefined || typeof origin === 'string');
}
