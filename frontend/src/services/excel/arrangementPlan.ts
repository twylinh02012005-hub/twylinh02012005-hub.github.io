import { planCargo, sideCargo, type CargoBox } from '../arrangementCargo';
import { bayCode } from '../autoStow';
import {
  BAY_CENTERS, BAY_TIER_CAPS, FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP, HULL_PAINT, PROPELLER_AXIS, PROPELLER_TOP,
} from '../containerShip';
import type { Point2 } from '../hydrostatics';
import {
  BULKHEADS, DECK_GEAR, DECK_HOUSES, hullPaths, INK, masts, profilePoints, PROPELLER_Z, RUDDER, RUDDER_STOCK, SHAFT, superstructure, type Scale, type SideBlock,
} from '../shipDrawing';
import type { Point } from '../shipOutline';
import { clipBelow } from '../stabilityCurves';
import { cargoZ, CONT_40, HOLD_TANK_TOP_Y, PORTS, ROW_PITCH, rowCenterX, rowsForBay, TIER_PITCH, type CargoContainer } from '../stowage';
import { Drawing } from './drawing';

const S = 7.4;
const [WIDTH, HEIGHT] = [1300, 690];
const [BASE, CENTER] = [330, 510];
const X = (z: number) => 110 + (z + 75) * S;
const H = (y: number) => BASE - y * S;
const W = (y: number) => CENTER + y * S;
const SCALE: Scale = { x: X, h: H, w: W };
/** Mặt nắp hầm cao hơn mép boong (m). */
const HATCH_TOP = 1.65;
const MAST = '#475569';

/** Trộn màu với nền trắng; Excel in đậm nhạt ổn định hơn so với màu trong suốt. */
const tint = (color: string, amount: number): string =>
  `#${[1, 3, 5].map((i) => Math.round(255 + (parseInt(color.slice(i, i + 2), 16) - 255) * amount).toString(16).padStart(2, '0')).join('')}`;
const closed = (points: readonly (readonly [number, number])[]) => `${points.map(([z, y], i) => `${i ? 'L' : 'M'}${X(z).toFixed(2)} ${H(y).toFixed(2)}`).join('')}Z`;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;
const span = ({ bay, half }: Pick<CargoBox, 'bay' | 'half'>) => {
  const length = half ? CONT_40.l / 2 - 0.1 : CONT_40.l;
  return { x: X(cargoZ({ bay, half, feet: half ? 20 : 40 }) - length / 2), width: length * S };
};
const metres = (x: number, digits = 0) => `${x.toFixed(digits).replace('.', ',')} m`;

/** Bản bố trí chung: nhìn bên từ mạn phải và nhìn bằng, kèm hàng đang có trên tàu và mớn hiện tại. */
export function arrangementPlan(containers: CargoContainer[], draft: number): Drawing {
  const drawing = new Drawing(WIDTH, HEIGHT);
  const hull = hullPaths(SCALE);
  const block = ({ z: [z0, z1], y: [y0, y1], fill, line = true }: SideBlock) =>
    drawing.rect(X(z0), H(y1), X(z1) - X(z0), H(y0) - H(y1), { fill, line: line ? INK : undefined, width: 0.8, name: 'Thượng tầng' });
  const title = (y: number, text: string) => drawing.text(8, y, text, { size: 12, bold: true, color: '#c00000', align: 'l' });

  // 1. Nhìn bên
  title(14, 'HÌNH CHIẾU ĐỨNG (NHÌN TỪ MẠN PHẢI)');
  drawing.rect(8, H(draft), X(77) - 8, H(-1.2) - H(draft), { fill: '#e3f3f9', name: 'Mặt nước' });
  block(RUDDER_STOCK);
  drawing.path(closed(RUDDER), { fill: '#7d93ab', line: INK, width: 0.8, name: 'Bánh lái' });
  drawing.path(closed(SHAFT), { fill: '#52677d', line: INK, width: 0.8, name: 'Trục chân vịt' });
  const radius = PROPELLER_TOP - PROPELLER_AXIS;
  drawing.rect(X(PROPELLER_Z) - 3, H(PROPELLER_AXIS + radius), 6, 2 * radius * S, { fill: '#e08a1e', line: INK, width: 0.8, name: 'Chân vịt' });
  for (const { from, to, width } of masts()) drawing.lines([[[X(from[0]), H(from[1])], [X(to[0]), H(to[1])]]], { line: MAST, width, name: 'Cột' });
  superstructure().forEach(block);

  const side = sideCargo(containers, [], 'port');
  const sideBox = (cargo: CargoBox) => {
    const { x, width } = span(cargo);
    const deck = hull.deckAt(BAY_CENTERS[cargo.bay]);
    const bottom = (cargo.zone === 'deck' ? deck + HATCH_TOP : HOLD_TANK_TOP_Y) + cargo.line * TIER_PITCH;
    // Tầng hầm trên cùng nhô vào thành miệng hầm nên bị nắp hầm che.
    const top = cargo.zone === 'deck' ? bottom + CONT_40.h : Math.min(bottom + CONT_40.h, deck);
    drawing.rect(x, H(top), width, (top - bottom) * S, { fill: tint(cargo.color!, 0.4 + 0.6 * cargo.fill), line: '#ffffff', width: 0.8, name: 'Container' });
  };
  let empty = '';
  BAY_CENTERS.forEach((z, bay) => {
    const hatch = hull.deckAt(z) + HATCH_TOP;
    drawing.rect(X(z - 6.5), H(hatch), 13 * S, HATCH_TOP * S, { fill: '#4c5a55', name: 'Nắp hầm' });
    const { x, width } = span({ bay });
    for (let tier = 0; tier < BAY_TIER_CAPS[bay]; tier += 1) empty += box(x, H(hatch + tier * TIER_PITCH + CONT_40.h), width, CONT_40.h * S);
    drawing.text(X(z), H(hatch + BAY_TIER_CAPS[bay] * TIER_PITCH) - 9, `Bay ${bayCode(bay)}`, { bold: true });
  });
  drawing.path(empty, { line: '#94a3b8', width: 0.6, dash: true, name: 'Ô trống trên boong' });
  side.filter((c) => c.zone === 'deck').forEach(sideBox);

  drawing.path(hull.profile, { fill: HULL_PAINT.topside, name: 'Thân tàu' });
  const profile = profilePoints() as Point2[];
  for (const [top, fill] of [[FEEDER_DESIGN_DRAFT + 0.35, HULL_PAINT.boottop], [FEEDER_DESIGN_DRAFT - 0.3, HULL_PAINT.bottom]] as const) {
    drawing.path(closed(clipBelow(profile, top)), { fill, name: 'Sơn vỏ' });
  }
  drawing.lines([...BULKHEADS.map((z): [Point, Point] => [[X(z), H(2)], [X(z), H(14)]]), [[X(BULKHEADS[0]), H(2)], [X(BULKHEADS[BULKHEADS.length - 1]), H(2)]]],
    { line: '#ffffff', width: 1, dash: true, name: 'Vách và đáy đôi' });
  side.filter((c) => c.zone === 'hold').forEach(sideBox);
  drawing.path(hull.strake, { line: '#ffffff', width: 1, name: 'Con trạch' });
  drawing.path(hull.profile, { line: INK, width: 2.2, name: 'Đường bao thân tàu' });
  const white = { bold: true, color: '#ffffff' };
  drawing.text(X(-58), H(11.4), 'Buồng máy', white).text(X(67.2), H(11.4), 'Két mũi', { ...white, size: 8 }).text(X(-70.6), H(11.4), 'Két lái', { ...white, size: 8 });
  [4, 3, 2, 1].forEach((hold, i) => drawing.text((X(BULKHEADS[i]) + X(BULKHEADS[i + 1])) / 2, H(1.05), `Hầm ${hold}`, { ...white, size: 8 }));

  const water = (y: number, color: string, text: string, up: boolean, dash?: boolean) => {
    drawing.lines([[[8, H(y)], [X(77), H(y)]]], { line: color, width: 1.3, dash, name: text });
    drawing.text(8, H(y) + (up ? -8 : 8), text, { size: 8, bold: true, color, align: 'l' });
  };
  water(FEEDER_DESIGN_DRAFT, '#b45309', `Thiết kế ${metres(FEEDER_DESIGN_DRAFT, 2)}`, draft <= FEEDER_DESIGN_DRAFT, true);
  water(draft, '#0e7490', `Giữa tàu ${metres(draft, 2)}`, draft > FEEDER_DESIGN_DRAFT);
  drawing.dimension([X(-75), 34], [X(75), 34], `LOA = ${metres(FEEDER_LOA)}`);
  drawing.dimension([X(-FEEDER_LPP / 2), 58], [X(FEEDER_LPP / 2), 58], `Lpp = ${metres(FEEDER_LPP)}`);
  drawing.dimension([X(77) + 22, H(FEEDER_DEPTH)], [X(77) + 22, H(0)], `D = ${metres(FEEDER_DEPTH)}`);
  const marks = Array.from({ length: FEEDER_LPP / 10 + 1 }, (_, i) => i * 10);
  const at = (mark: number) => X(mark - FEEDER_LPP / 2);
  drawing.lines([[[at(0), H(-1.9)], [at(FEEDER_LPP), H(-1.9)]], ...marks.map((m): [Point, Point] => [[at(m), H(-1.9)], [at(m), H(-1.9) + (m % 20 ? 4 : 7)]])], { line: '#64748b', width: 0.8, name: 'Thước dọc tàu' });
  marks.filter((m) => m % 20 === 0).forEach((m) => drawing.text(at(m), H(-1.9) + 16, m === 0 ? 'AP' : m === FEEDER_LPP ? 'FP' : metres(m), { size: 8 }));

  // 2. Nhìn bằng
  title(388, 'HÌNH CHIẾU BẰNG');
  drawing.path(hull.plan, { fill: '#dfe7f0', line: INK, width: 2.2, name: 'Mép boong' });
  drawing.path(hull.bulwark, { line: INK, width: 0.8, name: 'Mặt trong be chắn sóng' });
  DECK_GEAR.forEach(([z, y, length, breadth]) => drawing.rect(X(z - length / 2), W(y - breadth / 2), length * S, breadth * S, { fill: '#7d93ab', line: INK, width: 0.7, name: 'Tời, cọc bích' }));
  const rowY = (row: number) => W(rowCenterX(row) - ROW_PITCH / 2) + 0.5;
  const rowH = ROW_PITCH * S - 1;
  empty = '';
  BAY_CENTERS.forEach((z, bay) => {
    const [first, last] = rowsForBay(bay, 'deck');
    drawing.rect(X(z - 6.5), rowY(first) - 1.5, 13 * S, rowY(last) + rowH - rowY(first) + 3, { fill: '#bccad8', line: INK, width: 0.8, name: 'Nắp hầm' });
    const { x, width } = span({ bay });
    for (let row = first; row <= last; row += 1) empty += box(x, rowY(row), width, rowH);
    drawing.text(X(z), W(-FEEDER_BEAM / 2) - 9, `Bay ${bayCode(bay)}`, { bold: true });
  });
  drawing.path(empty, { line: '#64748b', width: 0.6, dash: true, name: 'Ô trống' });
  for (const cargo of planCargo(containers, [], 'port')) {
    const { x, width } = span(cargo);
    drawing.rect(x, rowY(cargo.line), width, rowH, { fill: tint(cargo.color!, cargo.zone === 'deck' ? 1 : 0.5), line: '#ffffff', width: 0.8, name: 'Container' });
  }
  DECK_HOUSES.forEach(({ z: [z0, z1], half, fill }) => drawing.rect(X(z0), W(-half), (z1 - z0) * S, 2 * half * S, { fill, line: INK, width: 0.8, name: 'Thượng tầng' }));
  drawing.lines([[[X(-78), CENTER], [X(77), CENTER]]], { line: '#64748b', width: 0.8, dash: true, name: 'Tim tàu' });
  drawing.text(X(-78) - 4, CENTER, 'LÁI', { bold: true, align: 'r' }).text(X(76), CENTER - 9, 'MŨI', { bold: true, align: 'l' });
  drawing.text(8, W(-10.5), 'Mạn trái', { color: '#b91c1c', align: 'l' }).text(8, W(10.5), 'Mạn phải', { color: '#047857', align: 'l' });
  drawing.dimension([X(77) + 22, W(-FEEDER_BEAM / 2)], [X(77) + 22, W(FEEDER_BEAM / 2)], `B = ${metres(FEEDER_BEAM)}`);

  // 3. Chú giải
  let x = 110;
  drawing.text(8, 640, 'Cảng dỡ:', { bold: true, align: 'l' });
  for (const port of PORTS.filter((p) => containers.some((c) => c.port === p.id))) {
    const count = containers.filter((c) => c.port === port.id).length;
    drawing.rect(x, 634, 18, 12, { fill: port.color, name: 'Chú giải' }).text(x + 24, 640, `${port.name}: ${count} container`, { align: 'l' });
    x += 190;
  }
  drawing.text(8, 664, containers.length
    ? 'Nhìn bên: màu càng đậm thì tầng càng đầy; hàng trong hầm vẽ xuyên qua vỏ. Nhìn bằng: màu nhạt là hàng trong hầm. Nét đứt là ô trống.'
    : 'Tàu chưa có hàng. Nét đứt là ô trống trên boong.', { align: 'l', size: 8.5 });
  return drawing;
}
