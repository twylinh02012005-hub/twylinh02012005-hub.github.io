import { rowCode, slotBay, tierCode } from '../../services/autoStow';
import { PORTS, type CargoContainer, type PortId } from '../../services/stowage';
import { formatNumber } from '../../utils/math';

export function portName(port: PortId): string {
  return PORTS.find((p) => p.id === port)?.name ?? port;
}

/** Vị trí viết đủ chữ, cùng cách gọi với nhãn trên cảnh 3D: "Bay 18, Row 06, Tier 84 trên boong". */
export const placeText = (c: CargoContainer): string =>
  `Bay ${slotBay(c)}, Row ${rowCode(c.row)}, Tier ${tierCode(c.zone, c.tier)} ${c.zone === 'hold' ? 'trong hầm' : 'trên boong'}`;

/** Container nào: cỡ, khối lượng và cảng dỡ. */
export const cargoText = (c: CargoContainer): string =>
  `container ${c.feet ?? 40} ft, ${formatNumber(c.weight, 1)} t, cảng dỡ ${portName(c.port)}`;

export const ZONE_TEXT = { auto: '', hold: ' (chỉ hầm)', deck: ' (chỉ boong)' };
