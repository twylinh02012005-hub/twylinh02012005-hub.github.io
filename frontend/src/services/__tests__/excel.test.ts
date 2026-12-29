import { unzipSync, strFromU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { describe, expect, it } from 'vitest';
import { FORMULAS } from '../../components/math/formulas';
import { feederDeckY } from '../deckHeight';
import { CalcError, columnLetters, createCalculator, shiftFormula } from '../excel/calc';
import { mathToText, texToText } from '../excel/texText';
import templateData from '../excel/khuon-bang-tinh.xlsx?inline';
import { excelFile, fillWorkbook, type ExcelInput } from '../excel/workbook';
import { WorkbookFile } from '../excel/workbookFile';
import { dossierOf } from '../loadingDossier';
import { computeLoadingStability } from '../loadingStability';
import { buildScenario, SCENARIOS, type ScenarioId } from '../scenarios';
import { computeKnCurve } from '../stabilityCurves';
import type { CargoContainer } from '../stowage';
import type { TankLoading } from '../tanks';
import { limits, stations, table } from './helpers';

interface State { containers: CargoContainer[]; tanks: TankLoading; density: number }

const template = Uint8Array.from(atob(templateData.slice(templateData.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const hull = { table, stations, limits };

/** Đầu vào của bảng tính, tính theo đúng chuỗi của bộ tính trong ứng dụng. */
function inputOf(state: State): ExcelInput {
  const ops = computeLoadingStability(table, state.containers, feederDeckY, state.tanks, state.density)!;
  const cargoKn = computeKnCurve(stations, ops.volume, ops.kgCorr);
  const dossier = dossierOf(hull, { ...state, lastOp: null, ops, cargoKn }, feederDeckY);
  return {
    ...dossier, containers: state.containers, ops, cargoKn, weather: dossier.weather!, hull, waiting: 0,
    shipName: 'SV Feeder 1200', scenario: 'thử', voyage: '=1+1', author: '<A & "B">', date: new Date(2026, 11, 29), formulas: FORMULAS,
  };
}
function scenario(id: ScenarioId): State {
  const { containers, density, ...tanks } = buildScenario(id) as ReturnType<typeof buildScenario> & { ballastFill: number; tankFills?: TankLoading };
  return { containers, tanks: tanks.tankFills ?? tanks.ballastFill, density };
}

/** Các ô lỗi trong cả sổ. */
const errorsIn = (file: WorkbookFile) => [...file.sheets].flatMap(([name, { rows }]) =>
  [...rows].flatMap(([row, { cells }]) => [...cells].filter(([, cell]) => cell.value instanceof CalcError).map(([col]) => `${name}!${columnLetters(col)}${row}`)));
/** Trang "So sánh": các đại lượng không khớp trong mức chấp nhận, hoặc không so được. */
const verdicts = (file: WorkbookFile) => Array.from({ length: 33 }, (_, i) => ({
  label: file.cell('So sánh', `A${5 + i}`)!.value, sheet: file.cell('So sánh', `B${5 + i}`)!.value, app: file.cell('So sánh', `C${5 + i}`)!.value, verdict: file.cell('So sánh', `G${5 + i}`)!.value,
}));
const mismatched = (file: WorkbookFile) => verdicts(file).filter(({ verdict }) => verdict !== 'Khớp');
/** Chênh lớn nhất ở mọi mép đoạn giữa hai cột của trang "Sức bền dọc". */
const strengthGap = (file: WorkbookFile, sheet: string, app: string) => Math.max(...Array.from({ length: 49 }, (_, i) =>
  Math.abs((file.cell('Sức bền dọc', `${sheet}${32 + i}`)!.value as number) - (file.cell('Sức bền dọc', `${app}${32 + i}`)!.value as number))));

describe('bảng tính Excel tính lại đúng số của phần mềm', () => {
  const file = fillWorkbook(template, inputOf(scenario('good')));

  it.each([...SCENARIOS.map((s, i) => [s.title, i + 1] as const), ['Trạng thái lúc xuất', 14] as const])('%s', (title, number) => {
    file.set('Hồ sơ tàu', 'B4', number);
    file.calculate();
    expect(file.cell('Hồ sơ tàu', 'B5')!.value).toContain(number === 14 ? 'lúc xuất' : title);
    expect(errorsIn(file)).toEqual([]);
    // GM âm thì khuôn không xét góc nghiêng và hai diện tích gió.
    const unstable = (file.cell('Ổn định', 'C25')!.value as number) <= 0.05;
    expect(mismatched(file).filter(({ verdict }) => !(unstable && verdict === 'GM âm, không xét'))).toEqual([]);
    // Diện tích mặt cắt nội suy giữa các mớn cách nhau 1 m nên lệch nhẹ; mômen dùng mức chấp nhận của trang "So sánh".
    expect(strengthGap(file, 'AG', 'AK')).toBeLessThan(10);
    expect(strengthGap(file, 'AH', 'AL')).toBeLessThan(file.cell('So sánh', 'F33')!.value as number);
  });

  it('có đủ trang, mỗi trang một việc', () => {
    expect([...file.sheets.keys()]).toEqual(['Hồ sơ tàu', 'Đường hình', 'Trị số đường hình', 'Bố trí chung', 'Bảng thuỷ tĩnh', 'Bảng KN', 'Đồ thị KN', 'Két', 'Dung tích két',
      'Hàng', 'Danh sách container', 'Ổn định', 'GZ', 'Đồ thị GZ', 'Thời tiết', 'Sức bền dọc', 'Đồ thị sức bền dọc', 'Tầm nhìn', 'So sánh', 'Công thức', 'Phương án']);
  });

  it('sửa đầu vào thì kết quả tính lại theo', () => {
    file.set('Hồ sơ tàu', 'B4', 14);
    file.calculate();
    const before = file.cell('Ổn định', 'C9')!.value as number;
    file.set('Hàng', 'F5', (file.cell('Hàng', 'E5')!.value as number) + 100);
    file.calculate();
    expect(file.cell('Ổn định', 'C9')!.value).toBeCloseTo(before + 100, 6);
    file.set('Hàng', 'F5', null);
    file.calculate();
  });

  it('hàng lệch mạn, nước ngọt', () => {
    const good = scenario('good');
    const containers = good.containers.filter((c) => c.row > 1 || c.zone === 'hold');
    const input = inputOf({ ...good, containers, density: 1 });
    const other = fillWorkbook(template, input);
    expect(errorsIn(other)).toEqual([]);
    expect(input.ops.tcg).toBeGreaterThan(0.05);
    expect(mismatched(other)).toEqual([]);
  });

  it('danh sách container cộng ra đúng tổng của trang Hàng', () => {
    const { containers } = scenario('good');
    const total = 4 + containers.length;
    for (const [list, cargo] of [['J', 'G'], ['N', 'O'], ['O', 'P'], ['P', 'N']]) {
      expect(file.cell('Danh sách container', `${list}${total}`)!.value).toBeCloseTo(file.cell('Hàng', `${cargo}29`)!.value as number, 6);
    }
  });

  it('tàu chưa có hàng vẫn xuất được', () => {
    const empty = fillWorkbook(template, inputOf(scenario('ballast')));
    expect(errorsIn(empty)).toEqual([]);
    expect(empty.cell('Danh sách container', 'B4')!.value).toBe('Tàu chưa có hàng');
  });
});

describe('tệp xlsx', () => {
  const files = unzipSync(excelFile(template, inputOf(scenario('good'))));
  const text = (path: string) => strFromU8(files[path]);

  it('mọi phần XML đọc được, mọi liên kết trỏ tới phần có thật', () => {
    for (const [path, bytes] of Object.entries(files)) {
      const xml = strFromU8(bytes);
      expect(xml, path).not.toMatch(/NaN|undefined|Infinity/);
      if (!path.endsWith('.rels')) continue;
      const folder = path.replace(/_rels\/[^/]+$/, '');
      for (const [, relation] of xml.matchAll(/<Relationship ([^>]*)\/>/g)) {
        const target = /Target="([^"]*)"/.exec(relation)![1];
        if (relation.includes('TargetMode="External"')) continue;
        const parts = (target.startsWith('/') ? target.slice(1) : folder + target).split('/');
        const full = parts.reduce<string[]>((all, part) => (part === '..' ? all.slice(0, -1) : [...all, part]), []).join('/');
        expect(Object.keys(files), `${path} → ${target}`).toContain(full);
      }
    }
  });

  it('chữ người dùng nhập chỉ là chữ, không thành công thức hay mã XML', () => {
    const sheet = text('xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<t xml:space="preserve">=1+1</t>');
    expect(sheet).toContain('&lt;A &amp; &quot;B&quot;&gt;');
  });

  it('đường hình và bố trí chung là bản vẽ có đủ các hình', () => {
    const drawings = Object.keys(files).filter((path) => /drawings\/drawing-/.test(path)).map(text);
    expect(drawings).toHaveLength(2);
    const [lines, arrangement] = ['MẶT CẮT NGANG', 'HÌNH CHIẾU ĐỨNG'].map((title) => drawings.find((xml) => xml.includes(title))!);
    expect(lines.match(/name="Sườn \d+ /g)).toHaveLength(22); // sườn 10 vẽ ở cả hai nửa
    expect(arrangement.match(/name="Container /g)!.length).toBeGreaterThan(100);
    for (const xml of drawings) {
      const ids = [...xml.matchAll(/<xdr:cNvPr id="(\d+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('số lưu sẵn trong đồ thị GZ là số của trạng thái hiện tại', () => {
    const input = inputOf(scenario('good'));
    const chart = Object.keys(files).filter((path) => /charts\/chart\d+\.xml$/.test(path)).map(text).find((xml) => xml.includes('GZ!$K$13'))!;
    const cache = chart.slice(chart.indexOf('GZ!$K$13'));
    const max = Math.max(...[...cache.slice(0, cache.indexOf('</c:numCache>')).matchAll(/<c:v>([^<]+)</g)].map((m) => Number(m[1])));
    expect(Math.abs(max - input.gzCriteria[0].value)).toBeLessThan(0.02);
  });
});

describe('bộ tính công thức', () => {
  const calc = (formula: string) => createCalculator(
    (_sheet, col, row) => (row === 9 ? { formula } : col === 1 && row <= 4 ? { value: row * 2 } : col === 2 && row <= 4 ? { value: 'abab'[row - 1] } : null),
  )('S', 5, 9);
  it.each([
    ['1+2*3^2', 19], ['-2^2', 4], ['2-3-4', -5], ['SUM(A1:A4)', 20], ['MATCH(5,A1:A4,1)', 2], ['INDEX(A1:B4,3,2)', 'a'],
    ['SUMIF(B1:B4,"b",A1:A4)', 12], ['COUNTIF(B1:B4,"a")', 2], ['COUNT(A1:B8)', 4], ['IFERROR(1/0,"không")', 'không'], ['IF(AND(1<2,"a"="A"),7,1/0)', 7],
    ['ROUND(2.5,0)', 3], ['"a"&"b"', 'ab'], ['SUMPRODUCT(A1:A2,A3:A4)', 44], ['IF(C1="",1,2)', 1], ['ISNUMBER(C1)', false], ['C1', 0], ['MIN(C1,3)', 3],
    ['MATCH(1,INDEX(((ROW(A1:A4)-1)>=1)*(A1:A4>4),0),0)', 3], ['"x">5', true],
  ])('%s', (formula, expected) => expect(calc(formula)).toBe(expected));
  it('lỗi được giữ lại thay vì thành số', () => {
    expect(calc('1/0')).toEqual(new CalcError('#DIV/0!'));
    expect(calc('MATCH(1,A1:A4,1)')).toEqual(new CalcError('#N/A'));
  });
  it('dời công thức như khi kéo ô: chỉ đổi phần không khóa', () => {
    expect(shiftFormula(`IF(A1="B2",'Bảng 1'!$C$3+D$4,LOG10(E5))`, 1, 2)).toBe(`IF(B3="B2",'Bảng 1'!$C$3+E$4,LOG10(F7))`);
  });
});

describe('công thức viết thành chữ', () => {
  it.each([
    [String.raw`GM = KM_T - KG - FSC`, 'GM = KM_T - KG - FSC'],
    [String.raw`BM_T = \dfrac{I_T}{\nabla}`, 'BM_T = I_T/∇'],
    [String.raw`KG = \dfrac{\sum w_i z_i}{\Delta}`, 'KG = (Σw_i·z_i)/Δ'],
    [String.raw`\varphi_d = \arctan\dfrac{2f}{B}`, 'φ_d = arctan(2f/B)'],
    [String.raw`KN = v_B\cos\varphi + c_{i+1}\,\Delta z`, 'KN = v_B·cosφ + c_(i+1)·Δz'],
    [String.raw`C_B = \dfrac{\nabla}{L\,B\,T}`, 'C_B = ∇/(L·B·T)'],
    [String.raw`f = \begin{cases} x/L & x < L \\ 1 & x \ge L \end{cases}`, 'f = x/L khi x < L; 1 khi x ≥ L'],
    [String.raw`\sqrt{r\,S} \ge 0{,}5^\circ`, '√(r·S) ≥ 0,5°'],
  ])('%s', (tex, text) => expect(texToText(tex)).toBe(text));
  it('mọi công thức của chương trình đổi được, không sót lệnh TeX', () => {
    for (const { name, tex, table: source = '', ship = '', note = '' } of FORMULAS.flatMap((g) => g.items)) {
      for (const text of [...tex.map(texToText), ...[name, source, ship, note].map(mathToText)]) expect(text, name).not.toMatch(/[\\{}$]|undefined/);
    }
  });
});
