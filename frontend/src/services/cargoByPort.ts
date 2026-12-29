import { countTeu, PORTS, type CargoContainer, type PortInfo } from './stowage';

export interface PortCargo extends PortInfo {
  count: number;
  teu: number;
  tonnes: number;
}

/** Hàng trên tàu gộp theo cảng dỡ, đủ mọi cảng kể cả cảng không có hàng. */
export function cargoByPort(containers: readonly CargoContainer[]): PortCargo[] {
  return PORTS.map((port) => {
    const items = containers.filter((c) => c.port === port.id);
    return { ...port, count: items.length, teu: countTeu(items), tonnes: items.reduce((sum, c) => sum + c.weight, 0) };
  });
}
