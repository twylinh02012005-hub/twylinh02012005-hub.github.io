import { PORTS, type PortId } from '../../services/stowage';

export function portName(port: PortId): string {
  return PORTS.find((p) => p.id === port)?.name ?? port;
}

export const warningText = (wrong?: string) => (wrong ? `\n⚠ Cảnh báo: ${wrong}` : '');
export const ZONE_TEXT = { auto: '', hold: ' (chỉ hầm)', deck: ' (chỉ boong)' };
