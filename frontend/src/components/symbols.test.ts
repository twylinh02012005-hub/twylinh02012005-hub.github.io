import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

/** Ký hiệu hình (mũi tên, dấu kiểm, tam giác, chấm tròn…). Giao diện dùng icon trong `ui/icons.tsx` thay cho chúng. */
const SYMBOL = /[\u2190-\u21ff\u2500-\u25ff\u2600-\u27bf\u2b00-\u2bff]/;
/** `MathText` và `ui/icons` là nơi đổi mũi tên trong câu chữ thành icon. */
const RENDERERS = ['./math/MathText.tsx', './ui/icons.tsx'];

const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, (text) => text.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '');

describe('giao diện dùng icon, không dùng ký hiệu trong phông chữ', () => {
  const files = Object.entries(sources).filter(([path]) => !path.includes('.test.') && !RENDERERS.includes(path));

  it('đọc được mã nguồn của các thành phần', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it.each(files)('%s', (_path, code) => {
    const found = withoutComments(code).split('\n').flatMap((line, i) => {
      if (!SYMBOL.test(line)) return [];
      // Mũi tên trong câu chữ được phép khi câu đó đi qua MathText hoặc FormulaStep.
      const onlyArrows = !SYMBOL.test(line.replaceAll('→', ''));
      return onlyArrows && /MathText|note=/.test(line) ? [] : [`dòng ${i + 1}: ${line.trim().slice(0, 100)}`];
    });
    expect(found).toEqual([]);
  });
});
