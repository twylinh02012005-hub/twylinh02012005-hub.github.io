/**
 * Thông số dung két của tàu mẫu SV Feeder 1200.
 * Dung tích tính theo hình học két (xấp xỉ hộp, két mũi thuôn dùng hệ số mũ).
 */

export type TankGroup = 'Nước dằn' | 'Nhiên liệu' | 'Nước ngọt' | 'Khác';

export interface TankSpec {
  id: string;
  name: string;
  group: TankGroup;
  position: string;
  capacity: number;
  soundingFull: number;
  specificGravity: number;
  shapeExp: number;
}

export const TANKS: TankSpec[] = [
  { id: 'forepeak', name: 'Két mũi (Forepeak)', group: 'Nước dằn', position: 'Trước hầm 1', capacity: 620, soundingFull: 12.6, specificGravity: 1.025, shapeExp: 1.3 },
  { id: 'db1', name: 'Két đáy hầm 1', group: 'Nước dằn', position: 'Dưới hầm 1', capacity: 820, soundingFull: 1.8, specificGravity: 1.025, shapeExp: 1 },
  { id: 'db2', name: 'Két đáy hầm 2', group: 'Nước dằn', position: 'Dưới hầm 2', capacity: 820, soundingFull: 1.8, specificGravity: 1.025, shapeExp: 1 },
  { id: 'db3', name: 'Két đáy hầm 3', group: 'Nước dằn', position: 'Dưới hầm 3', capacity: 820, soundingFull: 1.8, specificGravity: 1.025, shapeExp: 1 },
  { id: 'db4', name: 'Két đáy hầm 4', group: 'Nước dằn', position: 'Dưới hầm 4', capacity: 820, soundingFull: 1.8, specificGravity: 1.025, shapeExp: 1 },
  { id: 'sb-p1', name: 'Két mạn hầm 1 – trái', group: 'Nước dằn', position: 'Mạn trái, hầm 1', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-s1', name: 'Két mạn hầm 1 – phải', group: 'Nước dằn', position: 'Mạn phải, hầm 1', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-p2', name: 'Két mạn hầm 2 – trái', group: 'Nước dằn', position: 'Mạn trái, hầm 2', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-s2', name: 'Két mạn hầm 2 – phải', group: 'Nước dằn', position: 'Mạn phải, hầm 2', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-p3', name: 'Két mạn hầm 3 – trái', group: 'Nước dằn', position: 'Mạn trái, hầm 3', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-s3', name: 'Két mạn hầm 3 – phải', group: 'Nước dằn', position: 'Mạn phải, hầm 3', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-p4', name: 'Két mạn hầm 4 – trái', group: 'Nước dằn', position: 'Mạn trái, hầm 4', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'sb-s4', name: 'Két mạn hầm 4 – phải', group: 'Nước dằn', position: 'Mạn phải, hầm 4', capacity: 460, soundingFull: 9.0, specificGravity: 1.025, shapeExp: 1.08 },
  { id: 'wing-p', name: 'Két đỉnh mạn trái', group: 'Nước dằn', position: 'Dưới boong, hầm 2–3', capacity: 180, soundingFull: 2.2, specificGravity: 1.025, shapeExp: 1.05 },
  { id: 'wing-s', name: 'Két đỉnh mạn phải', group: 'Nước dằn', position: 'Dưới boong, hầm 2–3', capacity: 180, soundingFull: 2.2, specificGravity: 1.025, shapeExp: 1.05 },
  { id: 'fo-p', name: 'Két dầu FO – trái', group: 'Nhiên liệu', position: 'Phòng máy, mạn trái', capacity: 640, soundingFull: 6.5, specificGravity: 0.95, shapeExp: 1.05 },
  { id: 'fo-s', name: 'Két dầu FO – phải', group: 'Nhiên liệu', position: 'Phòng máy, mạn phải', capacity: 640, soundingFull: 6.5, specificGravity: 0.95, shapeExp: 1.05 },
  { id: 'fo-service', name: 'Két FO phục vụ', group: 'Nhiên liệu', position: 'Phòng máy', capacity: 65, soundingFull: 2.8, specificGravity: 0.95, shapeExp: 1 },
  { id: 'do-p', name: 'Két dầu DO – trái', group: 'Nhiên liệu', position: 'Phòng máy, mạn trái', capacity: 170, soundingFull: 5.2, specificGravity: 0.86, shapeExp: 1.05 },
  { id: 'do-s', name: 'Két dầu DO – phải', group: 'Nhiên liệu', position: 'Phòng máy, mạn phải', capacity: 170, soundingFull: 5.2, specificGravity: 0.86, shapeExp: 1.05 },
  { id: 'do-service', name: 'Két DO phục vụ', group: 'Nhiên liệu', position: 'Phòng máy', capacity: 45, soundingFull: 2.4, specificGravity: 0.86, shapeExp: 1 },
  { id: 'fw-p', name: 'Két nước ngọt – trái', group: 'Nước ngọt', position: 'Phòng máy, mạn trái', capacity: 230, soundingFull: 5.8, specificGravity: 1.0, shapeExp: 1.05 },
  { id: 'fw-s', name: 'Két nước ngọt – phải', group: 'Nước ngọt', position: 'Phòng máy, mạn phải', capacity: 230, soundingFull: 5.8, specificGravity: 1.0, shapeExp: 1.05 },
  { id: 'fw-service', name: 'Két FW phục vụ', group: 'Nước ngọt', position: 'Phòng máy', capacity: 60, soundingFull: 3.0, specificGravity: 1.0, shapeExp: 1 },
  { id: 'bilge', name: 'Két nước đáy tàu', group: 'Khác', position: 'Phòng máy', capacity: 40, soundingFull: 2.6, specificGravity: 0.95, shapeExp: 1 },
  { id: 'sludge', name: 'Két dầu cặn', group: 'Khác', position: 'Phòng máy', capacity: 50, soundingFull: 2.8, specificGravity: 0.95, shapeExp: 1 },
  { id: 'sewage', name: 'Két nước thải', group: 'Khác', position: 'Dưới thượng tầng', capacity: 30, soundingFull: 2.2, specificGravity: 1.0, shapeExp: 1 },
  { id: 'luboil', name: 'Két dầu nhờn', group: 'Khác', position: 'Phòng máy', capacity: 45, soundingFull: 2.6, specificGravity: 0.92, shapeExp: 1 },
];

export interface SoundingRow {
  percent: number;
  sounding: number;
  volume: number;
  fillPercent: number;
}

export function volumeAtSounding(tank: TankSpec, sounding: number): number {
  const fraction = Math.min(Math.max(sounding / Math.max(tank.soundingFull, 1e-9), 0), 1);
  return tank.capacity * Math.pow(fraction, tank.shapeExp);
}

export function soundingTable(tank: TankSpec): SoundingRow[] {
  const rows: SoundingRow[] = [];
  for (let percent = 0; percent <= 100; percent += 10) {
    const sounding = (tank.soundingFull * percent) / 100;
    const volume = volumeAtSounding(tank, sounding);
    rows.push({
      percent,
      sounding,
      volume,
      fillPercent: (volume / tank.capacity) * 100,
    });
  }
  return rows;
}

export function totalCapacity(group?: TankGroup): number {
  return TANKS.filter((tank) => !group || tank.group === group).reduce(
    (sum, tank) => sum + tank.capacity,
    0,
  );
}
