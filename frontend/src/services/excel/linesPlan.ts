import { buildFeederHull, FEEDER_BEAM, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from '../containerShip';
import type { Point } from '../shipOutline';
import { Drawing } from './drawing';

/** Bản vẽ đường hình và bảng trị số, đo trên chính vỏ dùng để tính thủy tĩnh, KN và sức bền dọc. */

/** 21 sườn lý thuyết, sườn 0 ở đường vuông góc lái. */
const STATIONS = Array.from({ length: 21 }, (_, i) => ({ number: i, z: (i / 20 - 0.5) * FEEDER_LPP }));
/** Đường nước đo trị số (m). Đáy hơi vát nên bắt đầu từ 1 m thay vì 0. */
const WATERLINES = [1, 2, 4, 6, 8, 10, 12, 14];
const GRID_HEIGHTS = [0, 2, 4, 6, 8, 10, 12, 14];
/** Khoảng cách các mặt cắt dọc tới tim tàu (m). */
const BUTTOCKS = [3, 6, 9];

type Hull = ReturnType<typeof buildFeederHull>;
interface Section { z: number; bottom: number; top: number; half: (y: number) => number }

/** Ranh giới của `test` giữa một điểm đúng và một điểm sai. */
function edge(test: (x: number) => boolean, inside: number, outside: number): number {
  for (let i = 0; i < 30; i += 1) {
    const middle = (inside + outside) / 2;
    if (test(middle)) inside = middle;
    else outside = middle;
  }
  return inside;
}

function sectionOf(hull: Hull, z: number): Section | null {
  const half = (y: number) => hull.sectionAt(z, y).halfBreadth;
  const inHull = (y: number) => half(y) > 1e-3;
  const probe = Array.from({ length: 65 }, (_, i) => 16 - i * 0.25).find(inHull);
  return probe === undefined ? null : { z, half, top: edge(inHull, probe, 17), bottom: edge(inHull, probe, -1) };
}

const sample = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const polyline = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');

/** Bảng trị số: sườn, vị trí từ AP, nửa chiều rộng ở từng đường nước, nửa chiều rộng và cao độ mép boong. Trống là ngoài vỏ. */
export function hullOffsets(): (number | null)[][] {
  const hull = buildFeederHull();
  return STATIONS.map(({ number, z }) => {
    const { bottom, top, half } = sectionOf(hull, z)!;
    return [number, z + FEEDER_LPP / 2, ...WATERLINES.map((y) => (y < bottom || y > top ? null : half(y))), half(top), top];
  });
}

const INK = '#0b2239';
const GRID = '#cbd5e1';
const COLOR = { hull: INK, waterline: '#1d6fa5', buttock: '#b45309', design: '#c00000' };

export function linesPlan(): Drawing {
  const hull = buildFeederHull();
  const S = 7.4;
  const drawing = new Drawing(1260, 860);
  const X = (z: number) => 70 + (z + 75) * S;
  const [aft, fore] = [-75, edge((z) => sectionOf(hull, z) !== null, 74, 82)];
  const sections = sample(aft, fore, 153).map((z) => sectionOf(hull, z)!).filter(Boolean);
  const [x0, x1] = [X(aft) - 14, X(fore) + 14];
  const title = (y: number, text: string) => drawing.text(x0, y, text, { size: 12, bold: true, color: COLOR.design, align: 'l' });

  // 1. Hình chiếu cạnh
  const H = (y: number) => 172 - y * S;
  title(16, 'HÌNH CHIẾU CẠNH');
  drawing.lines(GRID_HEIGHTS.map((y): [Point, Point] => [[x0, H(y)], [x1, H(y)]]), { line: GRID, width: 0.6, name: 'Lưới đường nước' });
  drawing.lines(STATIONS.map(({ z }): [Point, Point] => [[X(z), H(-1)], [X(z), H(17)]]), { line: GRID, width: 0.6, name: 'Lưới sườn' });
  for (const b of BUTTOCKS) {
    const line = sections.filter((s) => s.half(s.top) >= b).map((s): Point => [X(s.z), H(edge((y) => s.half(y) >= b, s.top, s.bottom))]);
    drawing.path(polyline(line), { line: COLOR.buttock, width: 1, name: `Mặt cắt dọc ${b} m` });
    // Nhãn nằm ngay sau nhánh mũi, ở độ cao 11 m là chỗ các đường tách nhau rõ.
    const [x] = line.filter(([, y]) => y >= H(11)).pop()!;
    drawing.text(x + 7, H(11), `CD ${b}`, { size: 7.5, color: COLOR.buttock, align: 'l' });
  }
  const deck = sections.map((s): Point => [X(s.z), H(s.top)]);
  drawing.path(`${polyline([...deck, ...sections.map((s): Point => [X(s.z), H(s.bottom)]).reverse()])}Z`, { line: COLOR.hull, width: 2.2, name: 'Đường bao vỏ' });
  drawing.lines([[[x0, H(FEEDER_DESIGN_DRAFT)], [x1, H(FEEDER_DESIGN_DRAFT)]]], { line: COLOR.design, width: 1.2, dash: true, name: 'Đường nước thiết kế' });
  drawing.text(X(0), H(FEEDER_DESIGN_DRAFT) - 8, `ĐNTK ${String(FEEDER_DESIGN_DRAFT).replace('.', ',')} m`, { size: 8, bold: true, color: COLOR.design });
  GRID_HEIGHTS.forEach((y) => drawing.text(x1 + 3, H(y), `ĐN ${y}`, { size: 7.5, color: COLOR.waterline, align: 'l' }));
  STATIONS.forEach(({ number, z }) => drawing.text(X(z), H(-2.4), number === 0 ? '0 (AP)' : number === 20 ? '20 (FP)' : String(number), { size: 8 }));
  drawing.dimension([X(-FEEDER_LPP / 2), 218], [X(FEEDER_LPP / 2), 218], `Lpp = ${FEEDER_LPP} m, 20 khoảng sườn × ${FEEDER_LPP / 20} m`);

  // 2. Hình chiếu bằng, một nửa vì tàu đối xứng
  const W = (half: number) => 372 - half * S;
  title(250, 'HÌNH CHIẾU BẰNG (NỬA CHIỀU RỘNG)');
  drawing.lines([0, ...BUTTOCKS, FEEDER_BEAM / 2].map((b): [Point, Point] => [[x0, W(b)], [x1, W(b)]]), { line: GRID, width: 0.6, name: 'Lưới mặt cắt dọc' });
  drawing.lines(STATIONS.map(({ z }): [Point, Point] => [[X(z), W(0)], [X(z), W(13.4)]]), { line: GRID, width: 0.6, name: 'Lưới sườn' });
  const breadth = (half: (s: Section) => number | null): Point[] => {
    const points = sections.flatMap((s): Point[] => { const b = half(s); return b === null ? [] : [[X(s.z), W(b)]]; });
    return [[points[0][0], W(0)], ...points, [points[points.length - 1][0], W(0)]];
  };
  for (const y of WATERLINES) {
    drawing.path(polyline(breadth((s) => (y < s.bottom || y > s.top ? null : s.half(y)))), { line: COLOR.waterline, width: 0.9, name: `Đường nước ${y} m` });
  }
  drawing.path(`${polyline(breadth((s) => s.half(s.top)))}Z`, { line: COLOR.hull, width: 2, name: 'Mép boong' });
  [0, ...BUTTOCKS].forEach((b) => drawing.text(x1 + 3, W(b), b ? `CD ${b}` : 'Tim tàu', { size: 7.5, color: b ? COLOR.buttock : INK, align: 'l' }));
  STATIONS.filter(({ number }) => number % 2 === 0).forEach(({ number, z }) => drawing.text(X(z), W(-1.6), String(number), { size: 8 }));

  // 3. Mặt cắt ngang: nửa lái bên trái, nửa mũi bên phải
  const B = 23;
  const [cx, base] = [420, 826];
  const at = (half: number, y: number): Point => [cx + half * B, base - y * B];
  title(414, 'MẶT CẮT NGANG');
  drawing.text(cx - 6.5 * B, 446, 'Sườn 0–10 (nửa lái)', { bold: true });
  drawing.text(cx + 6.5 * B, 446, 'Sườn 10–20 (nửa mũi)', { bold: true });
  drawing.lines(GRID_HEIGHTS.map((y): [Point, Point] => [at(-13.6, y), at(13.6, y)]), { line: GRID, width: 0.6, name: 'Lưới đường nước' });
  drawing.lines([0, ...BUTTOCKS, FEEDER_BEAM / 2].flatMap((b) => [b, -b]).map((b): [Point, Point] => [at(b, 0), at(b, 16)]), { line: GRID, width: 0.6, name: 'Lưới mặt cắt dọc' });
  GRID_HEIGHTS.forEach((y) => drawing.text(at(-13.8, y)[0], at(0, y)[1], `ĐN ${y}`, { size: 7.5, color: COLOR.waterline, align: 'r' }));
  BUTTOCKS.flatMap((b) => [b, -b]).forEach((b) => drawing.text(at(b, 0)[0], base + 10, `CD ${Math.abs(b)}`, { size: 7.5, color: COLOR.buttock }));
  for (const { number, z } of STATIONS) {
    const section = sectionOf(hull, z)!;
    for (const side of [...(number <= 10 ? [-1] : []), ...(number >= 10 ? [1] : [])]) {
      const points = sample(section.bottom, section.top, 70).map((y) => at(side * section.half(y), y));
      drawing.path(polyline([at(0, section.bottom), ...points]), { line: COLOR.hull, width: number === 10 ? 1.8 : 1, name: `Sườn ${number}` });
    }
  }
  // Các sườn giữa tàu gần trùng nhau nên chỉ ghi số cho sườn hai đầu.
  const label = (number: number, y: number) => {
    const half = sectionOf(hull, STATIONS[number].z)!.half(y);
    drawing.text(at((number < 10 ? -1 : 1) * (half - 0.42), y)[0], at(0, y)[1], String(number), { size: 8.5, bold: true });
  };
  ([[0, 6.6], [1, 7.4], [17, 3.2], [18, 4.4], [19, 5.6], [20, 7]] as const).forEach(([number, y]) => label(number, y));
  drawing.lines([[at(-13.6, FEEDER_DESIGN_DRAFT), at(13.6, FEEDER_DESIGN_DRAFT)]], { line: COLOR.design, width: 1.2, dash: true, name: 'Đường nước thiết kế' });
  drawing.dimension([cx - (FEEDER_BEAM / 2) * B, 432], [cx + (FEEDER_BEAM / 2) * B, 432], `B = ${FEEDER_BEAM} m`);

  // 4. Chú giải
  const notes: [string, string, boolean?][] = [
    [COLOR.hull, 'Vỏ, mép boong, sườn'], [COLOR.waterline, 'Đường nước (ĐN) ở 1, 2, 4, …, 14 m'],
    [COLOR.buttock, 'Mặt cắt dọc (CD), cách tim tàu 3, 6, 9 m'], [COLOR.design, 'Đường nước thiết kế (ĐNTK)', true],
  ];
  drawing.text(830, 470, 'Chú giải', { size: 11, bold: true, align: 'l' });
  notes.forEach(([color, text, dash], i) => {
    const y = 496 + i * 24;
    drawing.lines([[[830, y], [880, y]]], { line: color, width: 1.8, dash, name: 'Chú giải' }).text(890, y, text, { align: 'l' });
  });
  ['Vẽ từ vỏ dùng để tính thủy tĩnh, KN và sức bền dọc.', `Mặt cắt ngang vẽ lớn gấp ${(B / S).toFixed(1).replace('.', ',')} lần hai hình trên.`,
    'Trị số của từng sườn ghi ở trang "Trị số đường hình".'].forEach((text, i) => drawing.text(830, 610 + i * 22, text, { align: 'l' }));
  return drawing;
}
