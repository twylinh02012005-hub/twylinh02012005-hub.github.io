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
  { id: 'aftpeak', name: 'Két lái (Aft peak)', group: 'Nước dằn', position: 'Sau phòng máy', capacity: 380, soundingFull: 9.5, specificGravity: 1.025, shapeExp: 1.2 },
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

/* ------------------------------------------------------------------------ */
/*  Hình học két dùng cho tính toán ổn định (trọng tâm & mômen mặt thoáng)   */
/* ------------------------------------------------------------------------ */

/**
 * Két xấp xỉ hộp chữ nhật: dài l (dọc tàu), rộng b (ngang tàu), cao h.
 * - Trọng tâm chất lỏng ở độ cao đáy két + ½·(chiều cao mực chất lỏng).
 * - `subdivisions`: số ngăn dọc (vách dọc/sống đáy giữa) chia chiều rộng b,
 *   mỗi ngăn có mặt thoáng riêng → i = n·l·(b/n)³/12 = l·b³/(12·n²).
 * Toạ độ: LCG tính từ đường vuông góc lái (AP), TCG dương về mạn phải,
 * VCG tính từ đường cơ bản (ky).
 */
export interface TankGeometry {
  lcgFromAP: number;
  tcg: number;
  bottom: number;
  height: number;
  length: number;
  breadth: number;
  subdivisions: number;
}

export const TANK_GEOMETRY: Record<string, TankGeometry> = {
  aftpeak: { lcgFromAP: 3, tcg: 0, bottom: 6, height: 9.5, length: 7, breadth: 5.7, subdivisions: 1 },
  forepeak: { lcgFromAP: 133, tcg: 0, bottom: 2.0, height: 12.6, length: 8, breadth: 6.15, subdivisions: 1 },
  db1: { lcgFromAP: 118.1, tcg: 0, bottom: 0, height: 1.8, length: 26.4, breadth: 17.3, subdivisions: 2 },
  db2: { lcgFromAP: 91.3, tcg: 0, bottom: 0, height: 1.8, length: 26.4, breadth: 17.3, subdivisions: 2 },
  db3: { lcgFromAP: 64.5, tcg: 0, bottom: 0, height: 1.8, length: 26.4, breadth: 17.3, subdivisions: 2 },
  db4: { lcgFromAP: 37.7, tcg: 0, bottom: 0, height: 1.8, length: 26.4, breadth: 17.3, subdivisions: 2 },
  'sb-p1': { lcgFromAP: 118.1, tcg: -11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-s1': { lcgFromAP: 118.1, tcg: 11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-p2': { lcgFromAP: 91.3, tcg: -11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-s2': { lcgFromAP: 91.3, tcg: 11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-p3': { lcgFromAP: 64.5, tcg: -11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-s3': { lcgFromAP: 64.5, tcg: 11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-p4': { lcgFromAP: 37.7, tcg: -11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'sb-s4': { lcgFromAP: 37.7, tcg: 11.2, bottom: 1.8, height: 9.0, length: 26.4, breadth: 1.94, subdivisions: 1 },
  'wing-p': { lcgFromAP: 77.9, tcg: -11.2, bottom: 11.6, height: 2.2, length: 40, breadth: 2.05, subdivisions: 1 },
  'wing-s': { lcgFromAP: 77.9, tcg: 11.2, bottom: 11.6, height: 2.2, length: 40, breadth: 2.05, subdivisions: 1 },
  'fo-p': { lcgFromAP: 22, tcg: -7, bottom: 1.8, height: 6.5, length: 12, breadth: 8.2, subdivisions: 1 },
  'fo-s': { lcgFromAP: 22, tcg: 7, bottom: 1.8, height: 6.5, length: 12, breadth: 8.2, subdivisions: 1 },
  'fo-service': { lcgFromAP: 26, tcg: 0, bottom: 8, height: 2.8, length: 4, breadth: 5.8, subdivisions: 1 },
  'do-p': { lcgFromAP: 16, tcg: -8, bottom: 1.8, height: 5.2, length: 6, breadth: 5.45, subdivisions: 1 },
  'do-s': { lcgFromAP: 16, tcg: 8, bottom: 1.8, height: 5.2, length: 6, breadth: 5.45, subdivisions: 1 },
  'do-service': { lcgFromAP: 26, tcg: 3, bottom: 8, height: 2.4, length: 4, breadth: 4.7, subdivisions: 1 },
  'fw-p': { lcgFromAP: 8, tcg: -7, bottom: 2.5, height: 5.8, length: 6, breadth: 6.6, subdivisions: 1 },
  'fw-s': { lcgFromAP: 8, tcg: 7, bottom: 2.5, height: 5.8, length: 6, breadth: 6.6, subdivisions: 1 },
  'fw-service': { lcgFromAP: 26, tcg: -3, bottom: 8, height: 3.0, length: 4, breadth: 5.0, subdivisions: 1 },
};

/**
 * Thứ tự bơm nước dằn: mỗi nhóm gồm các két đối xứng được bơm đồng thời
 * (giữ tàu không nghiêng), nhóm sau chỉ bắt đầu khi nhóm trước đầy. Vì vậy
 * tại mỗi mức dằn chỉ có một nhóm két "lưng chừng" gây mômen mặt thoáng.
 */
export const BALLAST_SEQUENCE: string[][] = [
  ['aftpeak'],
  ['db4'],
  ['sb-p4', 'sb-s4'],
  ['db3'],
  ['sb-p3', 'sb-s3'],
  ['db2'],
  ['sb-p2', 'sb-s2'],
  ['db1'],
  ['sb-p1', 'sb-s1'],
  ['wing-p', 'wing-s'],
  ['forepeak'],
];

/** Mức đầy cố định của két nhiên liệu/nước ngọt trong chuyến đi (đang tiêu thụ → lưng chừng). */
export const CONSUMABLE_FILL: Record<string, number> = {
  'fo-p': 0.5,
  'fo-s': 0.5,
  'fo-service': 0.9,
  'do-p': 0.6,
  'do-s': 0.6,
  'do-service': 0.9,
  'fw-p': 0.5,
  'fw-s': 0.5,
  'fw-service': 0.8,
};

export interface TankCondition {
  id: string;
  name: string;
  group: TankGroup;
  fill: number;
  volume: number;
  weight: number;
  vcg: number;
  lcgFromAP: number;
  tcg: number;
  /** Mômen quán tính mặt thoáng i (m⁴) khi két lưng chừng, 0 nếu đầy/cạn. */
  inertia: number;
  /** Mômen mặt thoáng FSM = ρ·i (t·m). */
  fsm: number;
  slack: boolean;
}

/** Két coi là "lưng chừng" (có mặt thoáng) khi 2 % < mức đầy < 98 %. */
export function isSlack(fill: number): boolean {
  return fill > 0.02 && fill < 0.98;
}

export function tankCondition(tank: TankSpec, fill: number): TankCondition {
  const geo = TANK_GEOMETRY[tank.id];
  const f = Math.min(Math.max(fill, 0), 1);
  const volume = tank.capacity * f;
  const weight = volume * tank.specificGravity;
  const slack = isSlack(f);
  const inertia = geo && slack ? (geo.length * geo.breadth ** 3) / (12 * geo.subdivisions ** 2) : 0;
  return {
    id: tank.id,
    name: tank.name,
    group: tank.group,
    fill: f,
    volume,
    weight,
    vcg: geo ? geo.bottom + (f * geo.height) / 2 : 0,
    lcgFromAP: geo?.lcgFromAP ?? 0,
    tcg: geo?.tcg ?? 0,
    inertia,
    fsm: inertia * tank.specificGravity,
    slack,
  };
}

/** Phân bổ tổng nước dằn (tỉ lệ 0–1 của tổng dung tích) vào các két theo BALLAST_SEQUENCE. */
export function ballastFills(fraction: number): Record<string, number> {
  const capacityOf = (id: string) => TANKS.find((tank) => tank.id === id)?.capacity ?? 0;
  const total = BALLAST_SEQUENCE.flat().reduce((sum, id) => sum + capacityOf(id), 0);
  let remaining = Math.min(Math.max(fraction, 0), 1) * total;
  const fills: Record<string, number> = {};
  for (const group of BALLAST_SEQUENCE) {
    const groupCap = group.reduce((sum, id) => sum + capacityOf(id), 0);
    const take = Math.min(remaining, groupCap);
    const groupFill = groupCap > 0 ? take / groupCap : 0;
    for (const id of group) fills[id] = groupFill;
    remaining -= take;
  }
  return fills;
}

/** Tỷ lệ nước dằn trên tổng dung tích ứng với mức đầy từng két. */
export function ballastFraction(fills: Record<string, number>): number {
  return TANKS.filter((t) => t.group === 'Nước dằn')
    .reduce((sum, t) => sum + t.capacity * (fills[t.id] ?? 0), 0) / totalCapacity('Nước dằn');
}

/** Khối lượng nước dằn trong các két (t). */
export const ballastTonnes = (fills: Record<string, number>): number => TANKS.filter((t) => t.group === 'Nước dằn')
  .reduce((sum, t) => sum + t.capacity * (fills[t.id] ?? 0) * t.specificGravity, 0);

/** Đủ mặt mọi két dằn, mức trong khoảng 0–1; két không ghi thì coi là rỗng. */
export function completeFills(fills: Record<string, number>): Record<string, number> {
  const ballast = TANKS.filter((t) => t.group === 'Nước dằn').map((t) => [t.id, 0]);
  const given = Object.entries(fills).map(([id, fill]) => [id, Math.min(Math.max(fill, 0), 1)]);
  return Object.fromEntries([...ballast, ...given]);
}

/** Khi kéo thanh tổng dằn, chia lượng thay đổi theo thể tích còn trống hoặc đang có. */
export function adjustBallast(fills: Record<string, number>, target: number) {
  const tanks = TANKS.filter(t => t.group === 'Nước dằn');
  const current = ballastFraction(fills);
  const next = {...fills};
  if (Math.abs(target-current) < 1e-9) return next;
  for (const {id} of tanks) {
    const f = fills[id] ?? 0;
    const value = target < current ? f * target/current : f + (1-f)*(target-current)/(1-current);
    next[id] = Math.min(1,Math.max(0,value));
  }
  return next;
}

export type TankLoading = number | Record<string,number>;
/** Tình trạng các két có khai hình học. Két không có hình học thì không biết trọng tâm nên không đưa vào tải. */
export function tankConditions(loading: TankLoading): TankCondition[] {
  const fills = { ...CONSUMABLE_FILL, ...(typeof loading === 'number' ? ballastFills(loading) : loading) };
  return TANKS.filter((tank) => TANK_GEOMETRY[tank.id] && fills[tank.id] !== undefined).map((tank) =>
    tankCondition(tank, fills[tank.id]),
  );
}
