import { countTeu, PORTS, type CargoContainer, type PortInfo } from './stowage';

export interface PortCargo extends PortInfo {
  count: number;
  teu: number;
  tonnes: number;
}

/** Các cảng cần nêu tên: đủ các cảng trên tuyến, thêm cảng ngoài tuyến nếu phương án cũ có hàng đi đó. */
export const portsShown = (containers: readonly Pick<CargoContainer, 'port'>[]): PortInfo[] =>
  PORTS.filter((port) => port.id !== 'other' || containers.some((c) => c.port === port.id));

/** Hàng trên tàu gộp theo cảng dỡ, kể cả cảng trên tuyến không có hàng. */
export function cargoByPort(containers: readonly CargoContainer[]): PortCargo[] {
  return portsShown(containers).map((port) => {
    const items = containers.filter((c) => c.port === port.id);
    return { ...port, count: items.length, teu: countTeu(items), tonnes: items.reduce((sum, c) => sum + c.weight, 0) };
  });
}
