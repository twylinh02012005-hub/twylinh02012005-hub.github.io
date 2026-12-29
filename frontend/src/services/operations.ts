import type { CargoContainer } from './stowage';
import type { TankLoading } from './tanks';

export type OpKind = 'load' | 'discharge' | 'shift' | 'auto' | 'port' | 'lesson' | 'reset';

/** Loại thao tác ghi trong nhật ký, gồm cả chỉnh nước và hoàn tác. */
export type LogKind = OpKind | 'ballast' | 'density' | 'undo';

export interface OperationRecord {
  id: number;
  kind: OpKind;
  label: string;
}

/** Thao tác gần nhất kèm trạng thái ngay trước đó, để tính ảnh hưởng của thao tác. */
export interface LastOperation extends OperationRecord {
  /** Danh sách container ngay trước thao tác (để tính trạng thái "trước"). */
  prevContainers: CargoContainer[];
  prevTanks: TankLoading;
  prevDensity: number;
}
