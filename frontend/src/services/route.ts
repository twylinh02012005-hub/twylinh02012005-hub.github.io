import { PORTS, type PortId } from './stowage';

/** Cảng tàu đang nằm, nơi cẩu xếp hàng lên. Hàng có cảng xếp khác là hàng quá cảnh, đã nằm trên tàu khi cập cầu. */
export const HOME_PORT = 'Cát Lái';

/** Các cảng xếp theo thứ tự tàu ghé, từ nam ra bắc. Đều nằm trước cảng dỡ đầu tiên nên hợp với mọi cảng dỡ. */
export const LOAD_PORTS = ['Port Klang', 'Singapore', 'Cái Mép', HOME_PORT] as const;

/** Các cảng dỡ có tên trên tuyến, theo thứ tự ghé. */
const DISCHARGE_PORTS = PORTS.filter((p) => p.id !== 'other').sort((a, b) => a.dischargeOrder - b.dischargeOrder);

/** Thứ tự dỡ: cảng ghé trước xếp ở trên, cảng ghé sau xếp ở dưới. */
export const ROUTE = DISCHARGE_PORTS.map((p) => p.name).join(' → ');
/** Cả chuyến, từ cảng xếp đầu tiên tới cảng dỡ cuối cùng. */
export const VOYAGE = [...LOAD_PORTS, ROUTE].join(' → ');

/** Nên xếp hàng của mỗi cảng ở đâu trên tàu. */
export const PORT_PLACE: Record<PortId, string> = {
  danang: 'Dỡ đầu tiên, nên xếp ở trên: boong và các tầng hầm trên.',
  haiphong: 'Dỡ thứ hai, nên xếp ở giữa: trên hàng Hồng Kông, dưới hàng Đà Nẵng.',
  hongkong: 'Dỡ sau cùng trên tuyến, nên xếp ở đáy hầm.',
  other: 'Cảng sau Hồng Kông, dỡ sau cùng nên phải nằm dưới mọi hàng khác.',
};
