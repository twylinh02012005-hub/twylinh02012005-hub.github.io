import { PORTS, type CargoContainer } from './stowage';

/** Cảng tàu đang cập lúc đầu; các kịch bản và bài học đều dựng cho lượt xếp tại đây. */
export const HOME_PORT = 'Cát Lái';

/** Các cảng xếp theo thứ tự tàu ghé, từ nam ra bắc. Đều nằm trước cảng dỡ đầu tiên nên hợp với mọi cảng dỡ. */
export const LOAD_PORTS: readonly string[] = ['Port Klang', 'Singapore', 'Cái Mép', HOME_PORT];

/** Các cảng dỡ có tên trên tuyến, theo thứ tự ghé. Hàng `other` chỉ có trong phương án cũ. */
export const DISCHARGE_PORTS = PORTS.filter((p) => p.id !== 'other').sort((a, b) => a.dischargeOrder - b.dischargeOrder);

/** Thứ tự dỡ: cảng ghé trước xếp ở trên, cảng ghé sau xếp ở dưới. */
export const ROUTE = DISCHARGE_PORTS.map((p) => p.name).join(' → ');

/** Tên cảng đọc từ dữ liệu đã lưu; phương án cũ không ghi cảng đang cập. */
export const knownBerth = (name: string | undefined): string => (name && LOAD_PORTS.includes(name) ? name : HOME_PORT);

/** Hàng không ghi cảng xếp là hàng của kịch bản, bài học và phương án cũ, đều xếp tại Cát Lái. */
export const loadedAt = (c: Pick<CargoContainer, 'origin'>): string => c.origin ?? HOME_PORT;

/** Số container không phải do cẩu ở cảng đang cập xếp: đã có từ cảng trước, hoặc ghi xếp ở cảng tàu chưa tới. */
export function loadedElsewhere(containers: readonly CargoContainer[], berth: string): { before: number; after: number } {
  const here = LOAD_PORTS.indexOf(berth);
  const elsewhere = containers.filter((c) => loadedAt(c) !== berth);
  const after = elsewhere.filter((c) => LOAD_PORTS.indexOf(loadedAt(c)) > here).length;
  return { before: elsewhere.length - after, after };
}
