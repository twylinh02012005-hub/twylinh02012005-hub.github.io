import { strFromU8, strToU8, unzipSync, zipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { CalcError, columnLetters, columnNumber, createCalculator, shiftFormula, type Scalar } from './calc';

/**
 * Đọc một tệp .xlsx làm khuôn, sửa ô, tính lại rồi ghi ra tệp mới. Định dạng, độ rộng cột và đồ thị giữ nguyên như trong khuôn.
 */

export const escapeXml = (text: string): string =>
  // eslint-disable-next-line no-control-regex
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (text: string): string =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (_, hex, dec, name) => (name ? ENTITIES[name] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec))));
const attribute = (attributes: string, name: string): string | undefined => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attributes)?.[1];

export interface Cell { style: string; value: Scalar | CalcError; formula?: string }
interface Row { attributes: string; cells: Map<number, Cell> }
export interface Sheet { path: string; rows: Map<number, Row>; before: string; after: string }

const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

function parseSheet(path: string, xml: string, strings: string[]): Sheet {
  const [, before, body, after] = /^([\s\S]*?)<sheetData>([\s\S]*)<\/sheetData>([\s\S]*)$/.exec(xml.replace('<sheetData/>', '<sheetData></sheetData>'))!;
  const rows: Sheet['rows'] = new Map();
  // Excel ghi công thức kéo xuống một lần ở ô đầu, các ô sau chỉ ghi số hiệu.
  const shared = new Map<string, { formula: string; col: number; row: number }>();
  for (const [, attributes, inner = ''] of body.matchAll(/<row ([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row = Number(attribute(attributes, 'r'));
    const cells: Row['cells'] = new Map();
    for (const [, cell, content = ''] of inner.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = columnNumber(/[A-Z]+/.exec(attribute(cell, 'r')!)![0]);
      const type = attribute(cell, 't');
      const raw = /<v>([\s\S]*?)<\/v>/.exec(content)?.[1];
      const value = raw === undefined ? null
        : type === 's' ? strings[Number(raw)]
          : type === 'str' ? unescapeXml(raw)
            : type === 'b' ? raw === '1'
              : type === 'e' ? new CalcError(raw) : Number(raw);
      const [, formulaAttributes = '', text] = /<f([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(content) ?? [];
      let formula = text && unescapeXml(text);
      const index = attribute(formulaAttributes, 'si');
      if (index !== undefined) {
        if (formula) shared.set(index, { formula, col, row });
        else {
          const first = shared.get(index)!;
          formula = shiftFormula(first.formula, col - first.col, row - first.row);
        }
      }
      cells.set(col, { style: attribute(cell, 's') ?? '0', value, formula });
    }
    rows.set(row, { attributes, cells });
  }
  return { path, rows, before, after };
}

function cellXml(row: number, col: number, { style, value, formula }: Cell): string {
  const head = `<c r="${columnLetters(col)}${row}" s="${style}"`;
  const f = formula ? `<f>${escapeXml(formula)}</f>` : '';
  if (value === null) return f ? `${head}>${f}</c>` : `${head}/>`;
  if (value instanceof CalcError) return `${head} t="e">${f}<v>${value.message}</v></c>`;
  if (typeof value === 'number') return `${head}>${f}<v>${value}</v></c>`;
  if (typeof value === 'boolean') return `${head} t="b">${f}<v>${Number(value)}</v></c>`;
  return f ? `${head} t="str">${f}<v>${escapeXml(value)}</v></c>` : `${head} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

const parseRef = (ref: string): [number, number] => {
  const [, letters, row] = /^([A-Z]+)(\d+)$/.exec(ref)!;
  return [columnNumber(letters), Number(row)];
};

export class WorkbookFile {
  readonly sheets = new Map<string, Sheet>();
  private readonly files: Record<string, Uint8Array>;

  constructor(bytes: Uint8Array) {
    this.files = unzipSync(bytes);
    const strings = [...this.text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)]
      .map(([, item]) => [...item.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(([, text]) => unescapeXml(text)).join(''));
    const targets = new Map([...this.text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship ([^>]*)\/>/g)].map(([, a]) => [attribute(a, 'Id'), attribute(a, 'Target')]));
    for (const [, a] of this.text('xl/workbook.xml').matchAll(/<sheet ([^>]*)\/>/g)) {
      const path = `xl/${targets.get(attribute(a, 'r:id'))}`;
      this.sheets.set(unescapeXml(attribute(a, 'name')!), parseSheet(path, this.text(path), strings));
    }
    // Chữ đã đưa hết vào từng ô.
    this.dropPart('xl/sharedStrings.xml');
  }

  private text(path: string): string {
    return strFromU8(this.files[path]);
  }

  private dropPart(path: string): void {
    delete this.files[path];
    const name = path.split('/').pop()!;
    for (const list of ['[Content_Types].xml', 'xl/_rels/workbook.xml.rels']) {
      this.files[list] = strToU8(this.text(list).replace(new RegExp(`<(?:Override|Relationship) [^>]*${name}"[^>]*/>`), ''));
    }
  }

  sheet(name: string): Sheet {
    const sheet = this.sheets.get(name);
    if (!sheet) throw new Error(`Khuôn bảng tính không có trang "${name}"`);
    return sheet;
  }

  cell(name: string, ref: string): Cell | undefined {
    const [col, row] = parseRef(ref);
    return this.sheet(name).rows.get(row)?.cells.get(col);
  }

  /** Ghi hằng số vào một ô, giữ kiểu ô có sẵn (hoặc kiểu `style`). */
  set(name: string, ref: string, value: Scalar, style?: string): void {
    const [col, row] = parseRef(ref);
    this.put(name, col, row, { value: typeof value === 'number' && !Number.isFinite(value) ? 'không có' : value, style });
  }

  private put(name: string, col: number, row: number, { style, ...cell }: Omit<Cell, 'style'> & { style?: string }): void {
    const { rows } = this.sheet(name);
    let line = rows.get(row);
    if (!line) rows.set(row, line = { attributes: `r="${row}"`, cells: new Map() });
    line.cells.set(col, { ...cell, style: style ?? line.cells.get(col)?.style ?? '0' });
  }

  /**
   * Ghi danh sách từ dòng `first`, mỗi dòng lấy kiểu ô của dòng mẫu trong khuôn. Chuỗi bắt đầu bằng "=" trong `formulas` là công thức.
   * Phải ghi từ dưới lên hoặc đọc kiểu trước, nên kiểu của các dòng mẫu được chép lại trước khi ghi.
   */
  list(name: string, first: number, lines: { like: number; height?: number; values: (Scalar | { formula: string })[] }[]): void {
    const { rows } = this.sheet(name);
    const styles = new Map([...new Set(lines.map((l) => l.like))].map((row) => [row, new Map([...rows.get(row)!.cells].map(([col, cell]) => [col, cell.style]))]));
    lines.forEach(({ like, height, values }, i) => {
      const row = first + i;
      rows.set(row, { attributes: `r="${row}"${height ? ` ht="${height}" customHeight="1"` : ''}`, cells: new Map() });
      values.forEach((item, k) => {
        const style = styles.get(like)!.get(k + 1);
        if (item !== null && typeof item === 'object') this.put(name, k + 1, row, { value: null, formula: item.formula, style });
        else this.put(name, k + 1, row, { value: item, style });
      });
    });
  }

  /** Tính lại mọi công thức và cập nhật số trong các đồ thị. */
  calculate(): void {
    const read = createCalculator((name, col, row) => {
      const cell = this.sheet(name).rows.get(row)?.cells.get(col);
      if (!cell) return null;
      if (cell.formula) return { formula: cell.formula };
      if (cell.value instanceof CalcError) throw cell.value;
      return { value: cell.value };
    });
    for (const [name, { rows }] of this.sheets) {
      for (const [row, { cells }] of rows) for (const [col, cell] of cells) if (cell.formula) cell.value = read(name, col, row);
    }
    for (const path of Object.keys(this.files).filter((p) => /^xl\/charts\/chart\d+\.xml$/.test(p))) {
      this.files[path] = strToU8(this.text(path).replace(/<c:f>([^<]*)<\/c:f><c:numCache>([\s\S]*?)<\/c:numCache>/g, (_, ref: string, cache: string) => {
        const [, quoted, plain, from, to] = /^(?:'(.+)'|([^!]+))!\$([A-Z]+\$\d+):\$([A-Z]+\$\d+)$/.exec(unescapeXml(ref))!;
        const [[c1, r1], [c2, r2]] = [from, to].map((at) => parseRef(at.replace('$', '')));
        const points = Array.from({ length: (r2 - r1 + 1) * (c2 - c1 + 1) }, (_, i) => read(quoted ?? plain, c1 + (i % (c2 - c1 + 1)), r1 + Math.floor(i / (c2 - c1 + 1))));
        const format = /<c:formatCode>[\s\S]*?<\/c:formatCode>/.exec(cache)?.[0] ?? '';
        return `<c:f>${ref}</c:f><c:numCache>${format}<c:ptCount val="${points.length}"/>${
          points.map((v, i) => (typeof v === 'number' ? `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>` : '')).join('')}</c:numCache>`;
      }));
    }
  }

  /** Đặt một bản vẽ (nội dung `<xdr:wsDr>`) vào trang chưa có hình nào. */
  draw(name: string, drawing: string): void {
    const sheet = this.sheet(name);
    const file = `drawing-${this.sheets.size}-${[...this.sheets.keys()].indexOf(name)}.xml`;
    this.files[`xl/drawings/${file}`] = strToU8(XML + drawing);
    this.files[sheet.path.replace('worksheets/', 'worksheets/_rels/') + '.rels'] = strToU8(`${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELATIONS}/drawing" Target="../drawings/${file}"/></Relationships>`);
    this.files['[Content_Types].xml'] = strToU8(this.text('[Content_Types].xml')
      .replace('</Types>', `<Override PartName="/xl/drawings/${file}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`));
    sheet.after = sheet.after.replace('</worksheet>', '<drawing r:id="rId1"/></worksheet>');
  }

  save(): Uint8Array<ArrayBuffer> {
    const files = { ...this.files };
    // Excel tính lại khi mở, phòng khi cách làm tròn của hai bên khác nhau.
    files['xl/workbook.xml'] = strToU8(this.text('xl/workbook.xml').replace(/<calcPr [^>]*\/>/, '<calcPr calcId="191029" fullCalcOnLoad="1"/>'));
    for (const { path, rows, before, after } of this.sheets.values()) {
      const body = [...rows].sort(([a], [b]) => a - b).map(([row, { attributes, cells }]) =>
        `<row ${attributes}>${[...cells].sort(([a], [b]) => a - b).map(([col, cell]) => cellXml(row, col, cell)).join('')}</row>`).join('');
      files[path] = strToU8(`${before.replace(/<dimension [^>]*\/>/, '')}<sheetData>${body}</sheetData>${after}`);
    }
    return new Uint8Array(zipSync(files));
  }
}
