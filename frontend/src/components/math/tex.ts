import { formatFixed, formatNumber } from '../../utils/math';

/** Chuyển số và ký hiệu viết bằng chữ thường sang TeX. Mọi nơi hiện đại lượng đều đi qua tệp này. */

const SUPERSCRIPT: Record<string, string> = { '²': '2', '³': '3', '⁴': '4' };
const SUBSCRIPT: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2' };
const LETTERS: Record<string, string> = {
  Δ: '\\Delta ', δ: '\\delta ', Σ: '\\Sigma ', '∇': '\\nabla ', φ: '\\varphi ', ρ: '\\rho ', θ: '\\theta ',
};


/** Số đã định dạng kiểu Việt Nam ("−1.234,5") sang TeX: dấu phẩy và dấu chấm không bị giãn cách như dấu liệt kê. */
export function texNumber(text: string): string {
  return text.replace(/−/g, '-').replace(/,/g, '{,}').replace(/\./g, '{.}').replace(/—/g, '\\text{—}');
}

/** Đơn vị đứng thẳng, có khoảng hẹp trước; dấu độ và phần trăm không lẫn vào chữ. */
export function texUnit(unit: string): string {
  if (unit === '°') return '^\\circ';
  if (unit === '%') return '\\,\\%';
  const body = unit.replace(/·/g, '{\\cdot}').replace(/[²³⁴]/g, (ch) => `^${SUPERSCRIPT[ch]}`);
  return `\\,\\mathrm{${body}}`;
}

/** Số trong công thức, bớt số 0 thừa ở cuối. */
export function tn(value: number, digits = 2): string {
  return texNumber(formatNumber(value, digits));
}

/** Số có dấu (+/−) cho bảng thay đổi. `fixed`: luôn đủ số chữ số thập phân. */
export function signed(value: number, digits = 2, fixed = false): string {
  if (!Number.isFinite(value)) return '—';
  const format = fixed ? formatFixed : formatNumber;
  const text = format(Math.abs(value), digits);
  if (Math.abs(value) < 0.5 * 10 ** -digits) return format(0, digits);
  return value > 0 ? `+${text}` : `−${text}`;
}

/** Số trong công thức, đủ số chữ số thập phân để thay số và kết quả thẳng hàng. */
export const n = (value: number, digits = 2): string => texNumber(formatFixed(value, digits));

/** Như `n`, nhưng số âm đứng sau phép tính được đặt trong ngoặc. */
export const p = (value: number, digits = 2): string => {
  const text = n(value, digits);
  return text.startsWith('-') ? `(${text})` : text;
};

/** Kết quả của một bước tính: số đậm có màu, kèm đơn vị. */
export const out = (value: number, digits: number, unit: string): string =>
  `\\textcolor{#0891b2}{\\mathbf{${n(value, digits)}}}${texUnit(unit)}`;

export type MathPart = { text: string } | { tex: string; label: string };

const START = String.raw`(?<![\p{L}\p{N}_.,/])`;
const END = String.raw`(?![\p{L}\p{N}_])`;
const NAMES = 'MCTC|FSC|FSM|LCG|TCG|VCG|LCB|LCF|TPC|MTC|FWA|LOA|Lpp|Cwp|GM|KG|KM|KB|BM|KN|GZ|GG|Cb|Aw';

/** Biểu thức viết liền trong lời giải thích: dựng trọn thành một công thức thay vì từng ký hiệu rời. */
const EXPRESSIONS: Record<string, string> = {
  'T_φ = 2CB/√GM': 'T_\\varphi = 2CB/\\sqrt{GM}',
  'tanφ₁ = w·d/(Δ·GM)': '\\tan\\varphi_1 = w\\,d/(\\Delta\\,GM)',
  'ΔKG = Σw·Δz/Δ': '\\Delta KG = \\sum w\\,\\Delta z/\\Delta',
  'φ = arctan(TCG/GM₀)': '\\varphi = \\arctan(TCG/GM_0)',
  'FSC = Σρ·i/Δ': 'FSC = \\sum \\rho\\,i/\\Delta',
  'i = l·b³/(12·n²)': 'i = l\\,b^3/(12\\,n^2)',
  'TCG·cosφ': 'TCG\\cos\\varphi',
  'TCG ≠ 0': 'TCG \\ne 0',
  '∇(T)': '\\nabla(T)',
  'b ≥ a': 'b \\ge a',
  'b < a': 'b < a',
};
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const PATTERN = new RegExp([
  String.raw`\$(?<inline>[^$]+)\$`,
  `(?<expression>${Object.keys(EXPRESSIONS).map(escape).join('|')})`,
  `(?<symbol>${START}(?:[Δδ](?:[xyz]|T_M|t)|[ΔδΣ]?(?:${NAMES})(?:[₀₁₂]|_[A-Z0-9]|max|[tl])?|[A-Za-z]_(?:[A-Z]{1,2}|[a-z]\\d|φ|\\d)|[δΣ]?[φρ∇Δ](?:[₀₁₂]|[cdf])?|θ(?:w\\d|[a-z])?|lw[12]|[xyz]̄)${END})`,
].join('|'), 'gu');

function texSymbol(symbol: string): string {
  if (symbol.endsWith('̄')) return `\\bar{${symbol[0]}}`;
  const wind = /^(?:lw|l_w)(\d)$/.exec(symbol);
  if (wind) return `l_{w${wind[1]}}`;
  const [, prefix, base, sub] = /^([ΔδΣ]?)(.+?)(_.+|[₀₁₂]|max|(?<=GM|KM|BM)[tl]|(?<=φ)[cdf]|(?<=θ)(?:w\d|[a-z])|(?<=L)pp|(?<=^C)(?:b|wp)|(?<=^A)w)?$/u.exec(symbol)!;
  const letters = (text: string) => [...text].map((ch) => LETTERS[ch] ?? ch).join('');
  if (!sub) return letters(prefix + base);
  const index = sub.replace(/^_/, '').replace(/[₀₁₂]/g, (ch) => SUBSCRIPT[ch]);
  // KMt, BMl trong bảng là chiều ngang và chiều dọc, viết như trong công thức: KM_T, BM_L.
  const direction = /^[tl]$/.test(index) ? index.toUpperCase() : index;
  return `${letters(prefix + base).trimEnd()}_{${direction.length > 1 && /^[a-z]+$/.test(direction) ? `\\mathrm{${direction}}` : letters(direction).trimEnd()}}`;
}

/** Tách câu tiếng Việt thành chữ thường và phần toán (công thức, ký hiệu đại lượng). Con số và đơn vị là chữ thường.
 * Có thể tự đánh dấu công thức bằng `$…$`. */
export function splitMath(source: string): MathPart[] {
  const parts: MathPart[] = [];
  let last = 0;
  for (const match of source.matchAll(PATTERN)) {
    const { inline, expression, symbol } = match.groups!;
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    last = match.index + match[0].length;
    const tex = inline ?? EXPRESSIONS[expression] ?? texSymbol(symbol);
    parts.push({ tex, label: inline ? inline.replace(/\\/g, '') : match[0] });
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts;
}
