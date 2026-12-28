import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { signed, splitMath, texNumber, texUnit } from '../../components/math/tex';
import { FORMULAS } from '../../components/math/formulas';
import { LESSONS } from '../lessons';
import { SCENARIOS, scenarioWarning } from '../scenarios';
import { shipParticulars } from '../shipParticulars';

/** Các đoạn TeX tách được từ một câu. */
const math = (text: string) => splitMath(text).flatMap((part) => ('tex' in part ? [part.tex.trim()] : []));
/** Phần chữ thường còn lại. */
const plain = (text: string) => splitMath(text).map((part) => ('text' in part ? part.text : '·')).join('');
const render = (tex: string) => katex.renderToString(tex, { throwOnError: true, strict: false });

describe('số và đơn vị', () => {
  it('trong công thức: dấu phẩy, dấu chấm và dấu trừ đúng kiểu TeX', () => {
    expect(texNumber('−1.234,5')).toBe('-1{.}234{,}5');
    expect(texUnit('m³')).toBe('\\,\\mathrm{m^3}');
  });

  it('số có dấu: gần 0 thì không ghi dấu', () => {
    expect(signed(1.234)).toBe('+1,23');
    expect(signed(-1.234)).toBe('−1,23');
    expect(signed(-0.0001)).toBe('0');
    expect(signed(Number.NaN)).toBe('—');
  });
});

describe('tách ký hiệu trong câu', () => {
  it('ký hiệu có chỉ số', () => {
    expect(math('GM₀ và T_A, φ₀')).toEqual(['GM_{0}', 'T_{A}', '\\varphi_{0}']);
    expect(math('KMt / BMl / Lpp / Cwp')).toEqual(['KM_{T}', 'BM_{L}', 'L_{\\mathrm{pp}}', 'C_{\\mathrm{wp}}']);
    expect(math('θw1, θf')).toEqual(['\\theta_{w1}', '\\theta_{f}']);
    expect(math('Chu kỳ lắc T_φ (s)')).toEqual(['T_{\\varphi}']);
  });

  it('ký hiệu đi cùng số: chỉ ký hiệu thành công thức', () => {
    expect(math('Diện tích GZ 0–30°')).toEqual(['GZ']);
    expect(plain('GM₀ = −0,35 m')).toBe('· = −0,35 m');
  });

  it('số, đơn vị, số hiệu và chữ thường giữ nguyên', () => {
    for (const text of ['Mớn −0,35 m', '0,055 m·rad', 'Dung tích (m³)', '18.502 t', '504 N/m²', '4–28 t', 'Tiêu chuẩn IMO 2.2', 'Bay 04 · 12 container', 'QCVN 21:2016/BGTVT', 'Hãng GMC', '40 ft', '3 tầng']) {
      expect(math(text), text).toEqual([]);
      expect(plain(text)).toBe(text);
    }
  });

  it('công thức đánh dấu bằng $…$', () => {
    expect(splitMath('Hệ số $K$ thời tiết')).toEqual([{ text: 'Hệ số ' }, { tex: 'K', label: 'K' }, { text: ' thời tiết' }]);
  });
});

it('mọi công thức và ghi chú nguồn trong cửa sổ Thuật toán dựng được, không trùng tên', () => {
  const items = FORMULAS.flatMap((group) => group.items);
  for (const { name, tex, table = '', ship = '', note = '' } of items)
    for (const line of [...tex, ...[name, table, ship, note].flatMap(math)]) expect(() => render(line), `${name}: ${line}`).not.toThrow();
  expect(new Set(items.map((item) => item.name)).size).toBe(items.length);
});

it('mọi chuỗi hiện trên giao diện lấy từ services đều dựng được bằng KaTeX', () => {
  const texts = [
    ...LESSONS.flatMap((l) => [l.title, l.goal, ...l.watch, ...l.tasks, l.wrong ?? '']),
    ...SCENARIOS.flatMap((s) => [s.title, s.goal, scenarioWarning(s.id) ?? '']),
    ...shipParticulars([]).flatMap((g) => g.items.map((i) => `${i.label} ${i.value} ${i.unit ?? ''}`)),
  ];
  for (const text of texts) for (const tex of math(text)) expect(() => render(tex), `${text} → ${tex}`).not.toThrow();
  for (const lesson of LESSONS) expect(() => render(lesson.formula), lesson.id).not.toThrow();
});
