/** Đổi công thức TeX của chương trình sang chữ thường để ghi vào ô Excel, ví dụ `\dfrac{a+b}{c}` → `(a + b)/c`. */

const LETTERS: Record<string, string> = {
  Delta: 'Δ', delta: 'δ', nabla: '∇', rho: 'ρ', varphi: 'φ', eta: 'η', sum: 'Σ', int: '∫', dots: '…', circ: '°',
};
const RELATIONS: Record<string, string> = { approx: '≈', ge: '≥', le: '≤', ne: '≠', to: '→', Rightarrow: '⇒', times: '×', pm: '±', cdot: '·' };
const FUNCTIONS = new Set(['min', 'max', 'sin', 'cos', 'tan', 'arctan']);
const SPACES: Record<string, string> = { quad: '    ', qquad: '     ', ';': ' ', ' ': ' ', '!': '', left: '', right: '', '\\': ';  ' };
const SUPERSCRIPT: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', '*': '*', '°': '°' };

/** Phần trong ngoặc nhọn bắt đầu tại `at`, hoặc một ký hiệu nếu không có ngoặc. */
function group(tex: string, at: number): [body: string, next: number] {
  while (tex[at] === ' ') at += 1;
  if (tex[at] !== '{') {
    const command = /^\\(?:[a-zA-Z]+|.)/.exec(tex.slice(at));
    const body = command?.[0] ?? tex[at];
    return [body, at + body.length];
  }
  let depth = 0;
  for (let i = at; i < tex.length; i += 1) {
    if (tex[i] === '{') depth += 1;
    else if (tex[i] === '}') depth -= 1;
    if (depth === 0) return [tex.slice(at + 1, i), i + 1];
  }
  throw new Error(`Thiếu ngoặc đóng: ${tex}`);
}

/** Tử và mẫu có nhiều thừa số hoặc số hạng thì phải đặt trong ngoặc mới đọc đúng khi viết trên một dòng. */
const wrapped = (text: string, risky: RegExp) => (/^\([^()]*\)$/.test(text) || !risky.test(text) ? text : `(${text})`);
/** Phần trước là một thừa số. Dấu tổng, dấu tích phân và "max" kèm cận thì không: sau chúng là biểu thức, không phải phép nhân. */
const endsOperand = (text: string) => /[\p{L}\p{N}\p{M})\]²³°'*|]$/u.test(text) && !/(?:Σ|∫\S*|max_\([^)]*\))$/.test(text);
/** Phần sau bắt đầu bằng một thừa số, không phải dấu so sánh, khoảng cách hay vi phân. */
const startsOperand = (tex: string) => /^(?:[\p{L}\p{N}(]|\\(?:left|sum|sqrt|bar|[dt]?frac|Delta|nabla|rho|varphi|max|sin|cos)(?![a-zA-Z]))/u.test(tex) && !/^d(?:[xz]|\\varphi)/.test(tex);

function convert(tex: string, subscript = false): string {
  let out = '';
  for (let i = 0; i < tex.length;) {
    const ch = tex[i];
    if (ch === '\\') {
      const [, name] = /^\\([a-zA-Z]+|[^a-zA-Z])/.exec(tex.slice(i))!;
      i += name.length + 1;
      if (/frac$/.test(name)) {
        const [top, middle] = group(tex, i);
        const [bottom, next] = group(tex, middle);
        const text = `${wrapped(convert(top), /[+\-Σ∫]/)}/${wrapped(convert(bottom), /[\s+\-·×/]|\d\p{L}/u)}`;
        out += /arctan$/.test(out) ? `(${text})` : text;
        if (startsOperand(tex.slice(next))) out += '·';
        i = next;
      } else if (name === 'sqrt' || name === 'bar') {
        const [body, next] = group(tex, i);
        out += name === 'sqrt' ? `${endsOperand(out) ? '·' : ''}√(${convert(body)})` : `${convert(body)}\u0304`;
        i = next;
      } else if (name === 'text' || name === 'mathrm') {
        const [body, next] = group(tex, i);
        out += body.replace(/\\cdot\s*/g, '·');
        i = next;
      } else if (name === 'begin' || name === 'end') {
        // Các trường hợp của `cases` viết nối nhau, cách bằng dấu chấm phẩy.
        i = group(tex, i)[1];
      } else if (name === ',') {
        out += endsOperand(out) && startsOperand(tex.slice(i)) ? '·' : ' ';
      } else if (name in RELATIONS) {
        out += name === 'cdot' ? '·' : ` ${RELATIONS[name]} `;
      } else if (FUNCTIONS.has(name)) {
        out += endsOperand(out) ? `·${name}` : name;
      } else if (name in LETTERS) {
        out += name === 'sum' && endsOperand(out) && !out.endsWith('|') ? '·Σ' : LETTERS[name];
        // Trong TeX dấu cách sau tên lệnh không có nghĩa: "\Delta z" là Δz.
        if (startsOperand(tex.slice(i).trimStart())) while (tex[i] === ' ') i += 1;
      } else {
        if (!(name in SPACES)) throw new Error(`Chưa đổi được \\${name}: ${tex}`);
        out += SPACES[name];
      }
    } else if (ch === '_' || ch === '^') {
      const [body, next] = group(tex, i + 1);
      const text = convert(body, true).trim();
      if (ch === '_') out += /[\s+\-_]/.test(text) ? `_(${text})` : `_${text}`;
      else out += [...text].every((c) => c in SUPERSCRIPT) ? [...text].map((c) => SUPERSCRIPT[c]).join('') : `^${/^[\p{L}\p{N},]+$/u.test(text) ? text : `(${text})`}`;
      i = next;
    } else if (ch === '{') {
      const [body, next] = group(tex, i);
      // "{,}" là dấu phẩy thập phân.
      out += body === ',' ? ',' : convert(body, subscript);
      i = next;
    } else {
      i += 1;
      if (ch === '&') out += ' khi ';
      else if (ch === ',' && !subscript) out += ';';
      else if (ch === ' ' && endsOperand(out) && startsOperand(tex.slice(i))) out += '·';
      else out += ch;
    }
  }
  return out;
}

export const texToText = (tex: string): string => convert(tex).replace(/ +;/g, ';').replace(/(\S) {2,3}(?=\S)/g, '$1 ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

/** Câu có công thức đặt trong `$…$`. */
export const mathToText = (source: string): string => source.replace(/\$([^$]+)\$/g, (_, tex: string) => texToText(tex));
