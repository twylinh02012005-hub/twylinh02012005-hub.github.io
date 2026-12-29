import { TANK_GEOMETRY, type TankSpec } from './tanks';

export interface Extent { from: number; to: number }
export interface TankPlace {
  /** Dọc tàu, m từ AP. */
  x: Extent;
  /** Ngang tàu, m từ tim, dương về mạn phải. */
  y?: Extent;
  /** Cao độ, m từ đường cơ bản. Không có thì két không vẽ ở hình chiếu đứng. */
  h?: Extent;
}
const span = (from: number, to: number): Extent => ({ from, to });

/** Két phòng máy: vị trí quy ước để các két không vẽ chồng lên nhau. */
const MACHINERY: Record<string, TankPlace> = {
  'fw-p': { x: span(5, 11), y: span(-10.3, -3.7) },
  'fw-s': { x: span(5, 11), y: span(3.7, 10.3), h: span(2.5, 8.3) },
  'do-p': { x: span(12.6, 18.4), y: span(-10.7, -5.3) },
  'do-s': { x: span(12.6, 18.4), y: span(5.3, 10.7), h: span(1.8, 7) },
  'fo-p': { x: span(19, 24.4), y: span(-11.1, -2.9) },
  'fo-s': { x: span(19, 24.4), y: span(2.9, 11.1), h: span(1.8, 8.3) },
  'fo-service': { x: span(12.6, 18.4), y: span(-5, -1.8), h: span(9, 11.8) },
  'do-service': { x: span(12.6, 18.4), y: span(-1.6, 1.6) },
  'fw-service': { x: span(12.6, 18.4), y: span(1.8, 5), h: span(12, 14.2) },
  luboil: { x: span(19, 24.4), y: span(-2.6, -0.1), h: span(0.1, 1.7) },
  sludge: { x: span(19, 24.4), y: span(0.1, 2.6) },
  bilge: { x: span(5, 11), y: span(-3.4, -0.1) },
  sewage: { x: span(5, 11), y: span(0.1, 3.4), h: span(9, 11.2) },
};

/** Vị trí vẽ của két ở hai hình chiếu; két mạn và két đỉnh mạn được dạt ra để không chồng nhau. */
export function tankPlace(tank: TankSpec): TankPlace {
  const own = MACHINERY[tank.id];
  if (own) return own;
  const geo = TANK_GEOMETRY[tank.id];
  const x = span(geo.lcgFromAP - geo.length / 2, geo.lcgFromAP + geo.length / 2);
  const h = span(geo.bottom, geo.bottom + geo.height);
  const port = geo.tcg < 0;
  const mirror = (e: Extent) => (port ? span(-e.to, -e.from) : e);
  if (tank.id === 'aftpeak') return { x: span(x.from, 4.8), y: span(-5, 5), h };
  if (tank.id === 'forepeak') return { x: span(131.6, x.to), y: span(-7, 7), h };
  // Két đỉnh mạn nằm ngay trên két mạn, nên ở mặt bằng vẽ dạt ra phía mạn.
  if (tank.id.startsWith('wing')) return { x, y: mirror(span(10.6, 12.5)), h: port ? undefined : h };
  if (tank.id.startsWith('sb')) return { x, y: mirror(span(8.65, /[23]$/.test(tank.id) ? 10.6 : 12.5)), h: port ? undefined : h };
  return { x, y: span(-geo.breadth / 2, geo.breadth / 2), h };
}

const CODES: Record<string, string> = {
  aftpeak: 'LÁI', forepeak: 'MŨI', 'fo-service': 'FO-TN', 'do-service': 'DO-TN', 'fw-service': 'FW-TN',
  luboil: 'LO', sludge: 'CẶN', bilge: 'BILGE', sewage: 'THẢI',
};
/** Ký hiệu ngắn của két ghi trên bản vẽ. */
export const tankCode = (id: string) => CODES[id] ?? id.toUpperCase();
