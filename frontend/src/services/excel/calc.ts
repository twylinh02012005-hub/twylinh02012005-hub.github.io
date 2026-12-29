/**
 * Bộ tính công thức Excel, đủ dùng cho các hàm có trong khuôn bảng tính.
 * Kết quả ghi sẵn cạnh công thức trong tệp, nên mở ở chế độ Protected View hoặc xem trước trên điện thoại vẫn thấy số.
 */

/** null là ô trống: bằng 0, bằng chữ rỗng, và không tính là số. */
export type Scalar = number | string | boolean | null;
interface Grid { w: number; h: number; v: Scalar[] }
type Value = Scalar | Grid;
type Node = () => Value;

export class CalcError extends Error {}

/** Nội dung một ô: hằng số, hoặc công thức (không có dấu "=" ở đầu). Ô trống trả null. */
export type CellSource = (sheet: string, col: number, row: number) => { value: Scalar } | { formula: string } | null;

const TOKEN = /\s*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|"((?:[^"]|"")*)"|((?:'(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_]*)!)?\$?([A-Z]{1,3})\$?(\d+)(?![\p{L}\p{N}_(])(?::\$?([A-Z]{1,3})\$?(\d+))?|([\p{L}_][\p{L}\p{N}_]*)|(<=|>=|<>|[-+*/^&=<>(),]))/uy;

export const columnNumber = (letters: string): number => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export const columnLetters = (n: number): string => (n > 26 ? columnLetters(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

const isGrid = (v: Value): v is Grid => typeof v === 'object' && v !== null;
const scalar = (v: Value): Scalar => {
  if (!isGrid(v)) return v;
  if (v.v.length !== 1) throw new CalcError('#VALUE!');
  return v.v[0];
};
const num = (v: Value): number => {
  const s = scalar(v);
  if (typeof s === 'string') throw new CalcError('#VALUE!');
  return Number(s);
};
const finite = (x: number): number => {
  if (!Number.isFinite(x)) throw new CalcError('#NUM!');
  return x;
};
/** Hàm gộp (SUM, MAX…) bỏ qua ô trống và chữ trong vùng ô, giống Excel. */
const numbers = (args: Value[]): number[] => args.flatMap((a) => (isGrid(a) ? a.v.filter((x): x is number => typeof x === 'number') : a === null ? [] : [num(a)]));
const same = (a: Scalar, b: Scalar): boolean =>
  typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b || (a === null && isEmpty(b)) || (b === null && isEmpty(a));
const isEmpty = (a: Scalar) => a === 0 || a === '' || a === false;
/** Thứ tự khi so sánh khác kiểu: số < chữ < đúng/sai, giống Excel. */
const RANK = { number: 0, object: 0, string: 1, boolean: 2 } as Record<string, number>;
const order = (a: Scalar, b: Scalar): number => {
  const rank = RANK[typeof a] - RANK[typeof b];
  if (rank) return rank;
  return typeof a === 'string' ? a.localeCompare(b as string, 'vi') : Number(a) - Number(b);
};

function apply(op: string, a: Scalar, b: Scalar): Scalar {
  switch (op) {
    case '=': return same(a, b);
    case '<>': return !same(a, b);
    case '&': return `${a ?? ''}${b ?? ''}`;
    case '<': return order(a, b) < 0;
    case '>': return order(a, b) > 0;
    case '<=': return order(a, b) <= 0;
    case '>=': return order(a, b) >= 0;
    case '+': return num(a) + num(b);
    case '-': return num(a) - num(b);
    case '*': return num(a) * num(b);
    case '/': if (num(b) === 0) throw new CalcError('#DIV/0!'); return num(a) / num(b);
    default: return finite(num(a) ** num(b));
  }
}

function binary(op: string, a: Value, b: Value): Value {
  if (!isGrid(a) && !isGrid(b)) return apply(op, a, b);
  const shape = isGrid(a) ? a : (b as Grid);
  const pick = (v: Value, i: number) => (isGrid(v) ? v.v[i] : v);
  return { w: shape.w, h: shape.h, v: shape.v.map((_, i) => apply(op, pick(a, i), pick(b, i))) };
}

function match(x: Scalar, list: Scalar[], mode: number): number {
  let found = -1;
  if (mode === 0) found = list.findIndex((item) => same(item, x));
  // Bảng tăng dần: dòng cuối cùng không vượt x.
  else for (let i = 0; i < list.length && (list[i] as number) <= (x as number); i += 1) found = i;
  if (found < 0) throw new CalcError('#N/A');
  return found + 1;
}

const matching = (range: Value, want: Value): number[] => (range as Grid).v.flatMap((x, i) => (same(x, scalar(want)) ? [i] : []));
const math = (f: (x: number) => number) => ([x]: Value[]): number => finite(f(num(x)));

const FUNCTIONS: Record<string, (args: Value[]) => Value> = {
  SUM: (args) => numbers(args).reduce((s, x) => s + x, 0),
  MIN: (args) => Math.min(...numbers(args)),
  MAX: (args) => Math.max(...numbers(args)),
  SUMPRODUCT: (args) => {
    if (!isGrid(args[0])) return num(args[0]);
    const grids = args as Grid[];
    return grids[0].v.reduce<number>((s, _, i) => s + grids.reduce((p, g) => p * (typeof g.v[i] === 'number' ? g.v[i] : 0), 1), 0);
  },
  SUMIF: ([range, want, sum]) => matching(range, want).reduce((s, i) => s + num((sum as Grid).v[i]), 0),
  COUNTIF: ([range, want]) => matching(range, want).length,
  COUNT: (args) => args.flatMap((a) => (isGrid(a) ? a.v : [a])).filter((x) => typeof x === 'number').length,
  INDEX: ([range, row, col]) => {
    const g = range as Grid;
    if (col === undefined && num(row) === 0) return g;
    const [r, c] = col === undefined && g.h === 1 ? [1, num(row)] : [num(row), col === undefined ? 1 : num(col)];
    if (r < 1 || r > g.h || c < 1 || c > g.w) throw new CalcError('#REF!');
    return g.v[(r - 1) * g.w + c - 1];
  },
  MATCH: ([x, range, mode]) => match(scalar(x), (range as Grid).v, num(mode)),
  AND: (args) => args.every((a) => !!scalar(a)),
  OR: (args) => args.some((a) => !!scalar(a)),
  NOT: ([x]) => !scalar(x),
  ISNUMBER: ([x]) => typeof scalar(x) === 'number',
  ISTEXT: ([x]) => typeof scalar(x) === 'string',
  ROWS: ([range]) => (isGrid(range) ? range.h : 1),
  LEFT: ([text, n]) => String(scalar(text) ?? '').slice(0, num(n)),
  ROUND: ([x, digits]) => { const k = 10 ** num(digits); return (Math.sign(num(x)) * Math.round(Math.abs(num(x)) * k)) / k; },
  ABS: math(Math.abs), SIGN: math(Math.sign), SQRT: math(Math.sqrt), SIN: math(Math.sin), COS: math(Math.cos), INT: math(Math.floor),
  ATAN: math(Math.atan), RADIANS: math((x) => (x * Math.PI) / 180), DEGREES: math((x) => (x * 180) / Math.PI),
};

type Token = { kind: 'number' | 'text' | 'name' | 'op'; text: string } | { kind: 'ref'; sheet: string | null; from: [number, number]; to: [number, number] | null };

function tokenize(formula: string): Token[] {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < formula.length) {
    const start = TOKEN.lastIndex;
    const m = TOKEN.exec(formula);
    if (!m) throw new Error(`Không đọc được công thức tại "${formula.slice(start)}": ${formula}`);
    if (m[1] !== undefined) tokens.push({ kind: 'number', text: m[1] });
    else if (m[2] !== undefined) tokens.push({ kind: 'text', text: m[2].replace(/""/g, '"') });
    else if (m[4]) {
      tokens.push({
        kind: 'ref', sheet: m[3] ? m[3].slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'") : null,
        from: [columnNumber(m[4]), Number(m[5])], to: m[6] ? [columnNumber(m[6]), Number(m[7])] : null,
      });
    } else tokens.push(m[8] ? { kind: 'name', text: m[8] } : { kind: 'op', text: m[9] });
  }
  return tokens;
}

/** Thứ tự ưu tiên từ thấp đến cao. Dấu trừ đứng trước số ưu tiên hơn "^", đúng như Excel. */
const LEVELS = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']];

export function createCalculator(cell: CellSource) {
  const done = new Map<string, Scalar | CalcError>();
  const grids = new Map<string, Grid>();

  /** Giá trị một ô; ô lỗi trả CalcError. */
  function read(sheet: string, col: number, row: number): Scalar | CalcError {
    const key = `${sheet}!${col},${row}`;
    const known = done.get(key);
    if (known !== undefined) return known;
    const content = cell(sheet, col, row);
    let result: Scalar | CalcError;
    if (!content) result = null;
    else if ('value' in content) result = content.value;
    else {
      done.set(key, new CalcError('#REF!')); // Chặn vòng lặp công thức.
      try {
        // Công thức trỏ tới ô trống cho kết quả 0.
        result = scalar(compile(content.formula, sheet)()) ?? 0;
      } catch (error) {
        if (!(error instanceof CalcError)) throw error;
        result = error;
      }
    }
    done.set(key, result);
    return result;
  }

  function range(sheet: string, [c1, r1]: [number, number], to: [number, number] | null): Value {
    if (!to) {
      const value = read(sheet, c1, r1);
      if (value instanceof CalcError) throw value;
      return value;
    }
    const key = `${sheet}!${c1},${r1}:${to}`;
    let grid = grids.get(key);
    if (!grid) {
      grid = { w: to[0] - c1 + 1, h: to[1] - r1 + 1, v: [] };
      for (let row = r1; row <= to[1]; row += 1) {
        for (let col = c1; col <= to[0]; col += 1) {
          const value = read(sheet, col, row);
          if (value instanceof CalcError) throw value;
          grid.v.push(value);
        }
      }
      grids.set(key, grid);
    }
    return grid;
  }

  function compile(formula: string, sheet: string): Node {
    const tokens = tokenize(formula);
    let at = 0;
    const isOp = (text: string) => { const next = tokens[at]; return next?.kind === 'op' && next.text === text; };
    const expect = (text: string) => { if (!isOp(text)) throw new Error(`Thiếu "${text}" trong công thức: ${formula}`); at += 1; };

    function level(i: number): Node {
      if (i === LEVELS.length) return unary();
      let left = level(i + 1);
      for (let op = LEVELS[i].find(isOp); op; op = LEVELS[i].find(isOp)) {
        at += 1;
        const [a, b, sign] = [left, level(i + 1), op];
        left = () => binary(sign, a(), b());
      }
      return left;
    }
    function unary(): Node {
      if (!isOp('-')) return primary();
      at += 1;
      const inner = unary();
      return () => binary('*', inner(), -1);
    }
    function primary(): Node {
      const token = tokens[at];
      at += 1;
      if (token?.kind === 'number') { const x = Number(token.text); return () => x; }
      if (token?.kind === 'text') return () => token.text;
      if (token?.kind === 'ref') return () => range(token.sheet ?? sheet, token.from, token.to);
      if (token?.kind === 'name') return call(token.text);
      if (token?.kind === 'op' && token.text === '(') { const inner = level(0); expect(')'); return inner; }
      throw new Error(`Công thức sai: ${formula}`);
    }
    function call(name: string): Node {
      expect('(');
      const args: Node[] = [];
      // ROW cần địa chỉ của vùng ô chứ không cần giá trị.
      const area = tokens[at];
      while (!isOp(')')) { args.push(level(0)); if (!isOp(')')) expect(','); }
      expect(')');
      if (name === 'IF') return () => (scalar(args[0]()) ? args[1]() : (args[2]?.() ?? false));
      if (name === 'IFERROR') return () => { try { return args[0](); } catch (error) { if (error instanceof CalcError) return args[1](); throw error; } };
      if (name === 'ROW' && area?.kind === 'ref') {
        const last = (area.to ?? area.from)[1];
        const rows = Array.from({ length: last - area.from[1] + 1 }, (_, i) => area.from[1] + i);
        return () => ({ w: 1, h: rows.length, v: rows });
      }
      const run = FUNCTIONS[name];
      if (!run) throw new Error(`Chưa hỗ trợ hàm ${name}: ${formula}`);
      return () => run(args.map((arg) => arg()));
    }

    const root = level(0);
    if (at < tokens.length) throw new Error(`Công thức thừa ký tự: ${formula}`);
    return root;
  }

  return read;
}

/** Dời các địa chỉ không khóa bằng "$" trong công thức, như khi kéo công thức sang ô khác. */
export function shiftFormula(formula: string, cols: number, rows: number): string {
  return formula.replace(/"[^"]*"|'[^']*'|(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\p{L}\p{N}_(])/gu, (all, lockCol, col, lockRow, row, at: number) =>
    (col === undefined || /[\p{L}\p{N}_$]/u.test(formula[at - 1] ?? '') ? all
      : `${lockCol}${lockCol ? col : columnLetters(columnNumber(col) + cols)}${lockRow}${lockRow ? row : Number(row) + rows}`));
}
