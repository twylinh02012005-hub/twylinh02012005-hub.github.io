import { BAY_CENTERS, PORTS, type CargoContainer } from './stowage';

/**
 * Lượt làm hàng của một bay: hai cẩu bắt đầu ở hai bay giữa tàu rồi tiến ra mũi và lái.
 * Xếp dần từ một đầu tàu làm tàu chúi nhiều trong lúc làm hàng.
 */
export const bayTurn = (bay: number): number => Math.floor(Math.abs(bay - (BAY_CENTERS.length - 1) / 2)) + 1;

export interface WorkCell {
  turn: number;
  count: number;
  tonnes: number;
}

export interface WorkRow {
  id: string;
  label: string;
  /** Một ô cho mỗi bay (chỉ số như BAY_CENTERS); null: bay này không có việc. */
  cells: (WorkCell | null)[];
  count: number;
}

/** Trình tự làm hàng của sơ đồ bay: xếp hầm, xếp boong, rồi dỡ tại từng cảng theo thứ tự ghé. */
export function workPlan(containers: CargoContainer[], homePort: string): WorkRow[] {
  const transit = (c: CargoContainer) => !!c.origin && c.origin !== homePort;
  const row = (id: string, label: string, items: CargoContainer[]): WorkRow => {
    const bays = BAY_CENTERS.map((_, bay) => items.filter((c) => c.bay === bay));
    // Bỏ các lượt không có việc để số thứ tự liền nhau.
    const turns = [...new Set(bays.flatMap((list, bay) => (list.length ? [bayTurn(bay)] : [])))].sort((a, b) => a - b);
    return {
      id, label, count: items.length,
      cells: bays.map((list, bay) => (list.length
        ? { turn: turns.indexOf(bayTurn(bay)) + 1, count: list.length, tonnes: list.reduce((s, c) => s + c.weight, 0) }
        : null)),
    };
  };
  const loading = containers.filter((c) => !transit(c));
  const ports = [...PORTS].sort((a, b) => a.dischargeOrder - b.dischargeOrder);
  return [
    row('hold', 'Xếp hầm', loading.filter((c) => c.zone === 'hold')),
    row('deck', 'Xếp boong', loading.filter((c) => c.zone === 'deck')),
    ...ports.map((port) => row(port.id, port.id === 'other' ? 'Dỡ cảng khác' : `Dỡ ${port.name}`, containers.filter((c) => c.port === port.id))),
  ].filter((r) => r.count > 0);
}
