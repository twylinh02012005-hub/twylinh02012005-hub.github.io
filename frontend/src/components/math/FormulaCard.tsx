import clsx from 'clsx';
import { Katex } from './Katex';

export type FormulaTone = 'default' | 'good' | 'warn' | 'bad';

export interface FormulaCardProps {
  title: string;
  tex: string;
  value?: string;
  unit?: string;
  hint?: string;
  tone?: FormulaTone;
}

const tones: Record<FormulaTone, string> = {
  default: 'text-slate-800 dark:text-slate-100',
  good: 'text-emerald-600 dark:text-emerald-400',
  warn: 'text-amber-600 dark:text-amber-400',
  bad: 'text-rose-600 dark:text-rose-400',
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-',
};

/** Chuyển chuỗi số + đơn vị thuần văn bản sang TeX để render bằng KaTeX (số đậm, đơn vị roman). */
function valueToTex(value: string, unit?: string): string {
  const fragment = (raw: string): string =>
    raw
      .replace(/—/g, '-')
      .replace(/[\\%&#$_{}~^]/g, (ch) => `\\${ch}`)
      .replace(/(\d),(\d)/g, '$1{,}$2')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, (ch) => `^{${SUPERSCRIPT_DIGITS[ch]}}`)
      .replace(/\s+/g, '\\,')
      .replace(/[A-Za-z]+/g, (letters) => `\\mathrm{${letters}}`)
      .replace(/°/g, '^\\circ');
  const body = `\\mathbf{${fragment(value)}}`;
  return unit ? `${body}\\,${fragment(unit)}` : body;
}

export function FormulaCard({ title, tex, value, unit, hint, tone = 'default' }: FormulaCardProps) {
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white/60 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {hint && <span className="text-[10px] text-slate-400 dark:text-slate-500">{hint}</span>}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <Katex tex={tex} className="text-[13px] text-slate-600 dark:text-slate-300" />
        {value !== undefined && (
          <Katex
            tex={valueToTex(value, unit)}
            className={clsx('text-[20px] leading-none', tones[tone])}
          />
        )}
      </div>
    </div>
  );
}
