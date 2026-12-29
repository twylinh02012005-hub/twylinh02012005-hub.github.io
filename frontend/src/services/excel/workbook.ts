import { positionCodeSpaced, rowCode } from '../autoStow';
import type { HullModel } from '../loadingDossier';
import { containerPosition, draftForVolume, LIGHTSHIP } from '../loadingStability';
import {
  BRIDGE, FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP,
} from '../shipConstants';
import { feederDeckY } from '../deckHeight';
import { areaBelow, computeKnCurve, hydrostaticRows } from '../stabilityCurves';
import { cargoZ, CONT_40, countTeu, displayBayNumber, PORTS, TIER_PITCH, type CargoContainer } from '../stowage';
import { soundingTable, TANK_GEOMETRY } from '../tanks';
import { WEATHER } from '../weatherCriterion';
import { arrangementPlan } from './arrangementPlan';
import { columnLetters, type Scalar } from './calc';
import { hullOffsets, linesPlan } from './linesPlan';
import { CARGO_GROUPS, LOAD_TANKS, presetColumns, scenarioColumn, type SolvedLoading } from './scenarioColumn';
import { mathToText, texToText } from './texText';
import { WorkbookFile } from './workbookFile';

export interface FormulaText {
  title: string;
  items: { name: string; tex: string[]; table?: string; ship?: string; note?: string }[];
}

/** Mọi thứ ghi vào bảng tính. Các kết quả phải thuộc cùng một trạng thái tải. */
export interface ExcelInput extends SolvedLoading {
  shipName: string;
  scenario: string;
  voyage: string;
  author: string;
  date: Date;
  /** Số container còn chờ cẩu, chưa nằm trong kết quả tính. */
  waiting: number;
  hull: HullModel;
  formulas: FormulaText[];
}

/** Tỷ trọng nước của bảng KN trong khuôn; tỷ trọng khác thì khuôn tự quy đổi lượng chiếm nước. */
const TABLE_DENSITY = 1.025;
const HYDRO_ROWS = 26;
const KN_DISPLACEMENTS = Array.from({ length: 21 }, (_, i) => 7000 + i * 1000);
const AREA_DRAFTS = Array.from({ length: 15 }, (_, i) => i);

/** Ghi một khối số, `null` là ô để nguyên như trong khuôn. */
function block(file: WorkbookFile, sheet: string, col: number, row: number, values: (Scalar | undefined)[][]): void {
  values.forEach((line, i) => line.forEach((value, j) => {
    if (value !== null && value !== undefined) file.set(sheet, `${columnLetters(col + j)}${row + i}`, value);
  }));
}

/** Số liệu cố định của tàu: kích thước, bảng thủy tĩnh, bảng KN, két, diện tích mặt cắt, 13 phương án có sẵn. */
function shipData(file: WorkbookFile, hull: HullModel): void {
  const { table, stations } = hull;
  block(file, 'Hồ sơ tàu', 2, 7, [
    FEEDER_LOA, FEEDER_LPP, FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, LIGHTSHIP.weight, LIGHTSHIP.kg, LIGHTSHIP.lcgFromAP, LIGHTSHIP.tcg,
    WEATHER.floodAngle, WEATHER.pressure, WEATHER.bilgeKeelArea, null, null, TIER_PITCH, CONT_40.h, BRIDGE.eyeAboveDeck, BRIDGE.eyeZ,
  ].map((x) => [x]));

  const hydro = hydrostaticRows(table, 0, FEEDER_LPP, FEEDER_BEAM).filter((row) => row.draft >= 1).slice(0, HYDRO_ROWS);
  block(file, 'Bảng thuỷ tĩnh', 2, 4, hydro.map((r) => [r.draft, r.waterplaneArea, r.lcf, r.volume, null, r.lcb, r.kb, null, null, r.bmt, r.bml]));
  block(file, 'Bảng KN', 1, 4, KN_DISPLACEMENTS.map((displacement) => {
    const volume = displacement / TABLE_DENSITY;
    return [displacement, draftForVolume(table, volume), ...computeKnCurve(stations, volume, 0).map((p) => p.kn)];
  }));

  block(file, 'Két', 2, 5, LOAD_TANKS.map((tank) => {
    const { bottom, height, lcgFromAP, tcg, length, breadth, subdivisions } = TANK_GEOMETRY[tank.id];
    return [tank.name, tank.group, tank.capacity, tank.specificGravity, null, null, null, bottom, height, null, null, lcgFromAP, tcg, null, null, null, length, breadth, subdivisions];
  }));
  LOAD_TANKS.forEach((tank, i) => block(file, 'Dung tích két', 4 + i, 43, [[tank.soundingFull], ...soundingTable(tank).map((r) => [r.volume])]));
  block(file, 'Hàng', 4, 5, CARGO_GROUPS.map(({ bay, half }) => [cargoZ({ bay, half, feet: half ? 20 : 40 }) + FEEDER_LPP / 2]));
  block(file, 'Sức bền dọc', 3, 32, stations.polygons.map((polygon) => AREA_DRAFTS.map((d) => areaBelow(polygon, d))));
  const presets = presetColumns(hull);
  presets.forEach((column, i) => block(file, 'Phương án', 4 + i, 4, column.map((x) => [x])));
}

function offsetSheet(file: WorkbookFile): void {
  file.list('Trị số đường hình', 4, hullOffsets().map((values) => ({ like: 4, values })));
}

const portName = (c: CargoContainer) => PORTS.find((p) => p.id === c.port)?.name ?? c.port;
const formula = (text: string) => ({ formula: text });

function cargoSheet(file: WorkbookFile, containers: CargoContainer[]): void {
  const sorted = [...containers].sort((a, b) => positionCodeSpaced(a).localeCompare(positionCodeSpaced(b)));
  const lines = sorted.map((c, i) => {
    const r = 4 + i;
    const { vcg, lcgFromAP, tcg } = containerPosition(c, feederDeckY);
    return {
      like: 4,
      values: [i + 1, positionCodeSpaced(c), String(displayBayNumber(c.bay)).padStart(2, '0'), rowCode(c.row), c.feet !== 20 ? 'Cả bay' : c.half === 'stern' ? 'Nửa lái' : 'Nửa mũi',
        c.feet ?? 40, c.zone === 'hold' ? 'Hầm' : 'Boong', c.origin ?? '', portName(c), c.weight, lcgFromAP, tcg, vcg,
        formula(`J${r}*K${r}`), formula(`J${r}*L${r}`), formula(`J${r}*M${r}`)],
    };
  });
  const [last, total] = [3 + sorted.length, 4 + sorted.length];
  const sum = (col: string) => formula(`SUM(${col}4:${col}${last})`);
  const mean = (col: string) => formula(`${col}${total}/J${total}`);
  file.list('Danh sách container', 4, [...lines, {
    like: 5,
    values: sorted.length
      ? [null, 'Tổng', null, null, null, `${countTeu(sorted)} TEU`, null, null, null, sum('J'), mean('N'), mean('O'), mean('P'), sum('N'), sum('O'), sum('P')]
      : [null, 'Tàu chưa có hàng', ...Array<null>(14).fill(null)],
  }]);
}

/** Số dòng chữ cần để hiện hết các ô, theo độ rộng cột (ký tự) trong khuôn. */
const wrappedLines = (cells: string[], widths: number[]) =>
  Math.max(...cells.map((text, i) => text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / widths[i])), 0)));

function formulaSheet(file: WorkbookFile, formulas: FormulaText[]): void {
  file.list('Công thức', 4, formulas.flatMap((group, i) => [
    { like: 5, values: [i + 1, group.title, null, null, null, null] },
    ...group.items.map((item, j) => {
      const cells = [item.name, item.tex.map(texToText).join('\n'), item.table, item.ship, item.note].map((text) => mathToText(text ?? ''));
      return { like: 4, height: 15 * wrappedLines(cells, [40, 78, 46, 40, 66]) + 3, values: [`${i + 1}.${j + 1}`, ...cells] };
    }),
  ]));
}

/** Điền trạng thái tải hiện tại vào khuôn và tính lại mọi công thức. */
export function fillWorkbook(template: Uint8Array, input: ExcelInput): WorkbookFile {
  const { hull, ops, containers, date } = input;
  const file = new WorkbookFile(template);
  shipData(file, hull);
  block(file, 'Phương án', 17, 4, scenarioColumn(`Trạng thái trên phần mềm lúc xuất (${input.scenario})`, input).map((x) => [x]));

  // Các ô nhập mẫu của phần nội suy đặt sẵn ở trạng thái hiện tại.
  file.set('Bảng thuỷ tĩnh', 'C35', ops.draftMid);
  file.set('Bảng thuỷ tĩnh', 'C49', ops.displacement);
  file.set('Bảng KN', 'B29', (ops.displacement / ops.density) * TABLE_DENSITY);

  file.set('Hồ sơ tàu', 'B3', input.shipName);
  const [label, unit] = ['A3', 'C3'].map((ref) => file.cell('Hồ sơ tàu', ref)!.style);
  const plain = file.cell('Hồ sơ tàu', 'B5')!.style;
  ([
    ['Chuyến', input.voyage.trim()], ['Người lập', input.author.trim()],
    ['Ngày xuất', [date.getDate(), date.getMonth() + 1, date.getFullYear()].map((n) => String(n).padStart(2, '0')).join('/')],
    ['Container trên tàu', containers.length, `${countTeu(containers)} TEU`], ['Container còn chờ cẩu, chưa tính', input.waiting],
  ] as [string, Scalar, string?][]).forEach(([name, content, note], i) => {
    file.set('Hồ sơ tàu', `A${26 + i}`, name, label);
    file.set('Hồ sơ tàu', `B${26 + i}`, content, plain);
    file.set('Hồ sơ tàu', `C${26 + i}`, note ?? null, unit);
  });

  offsetSheet(file);
  cargoSheet(file, containers);
  formulaSheet(file, input.formulas);
  file.calculate();
  file.draw('Đường hình', linesPlan().xml());
  file.draw('Bố trí chung', arrangementPlan(containers, ops.draftMid).xml());
  return file;
}

/** Tệp `.xlsx` hoàn chỉnh, dựng từ khuôn `khuon-bang-tinh.xlsx`. */
export const excelFile = (template: Uint8Array, input: ExcelInput): Uint8Array<ArrayBuffer> => fillWorkbook(template, input).save();
