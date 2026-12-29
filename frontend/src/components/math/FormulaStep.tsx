import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Steady } from '../ui/Steady';
import { Katex } from './Katex';
import { MathText } from './MathText';

export interface FormulaStepProps {
  /** Số thứ tự hoặc ký hiệu bước. */
  index?: ReactNode;
  title: ReactNode;
  /** Công thức tổng quát (TeX). */
  formula: string;
  /** Thay số (TeX), có thể nhiều dòng. */
  substitution?: string | string[];
  note?: ReactNode;
  tone?: 'default' | 'good' | 'bad';
}

/** Một bước tính: tên đại lượng → công thức → thay số → kết quả. */
export function FormulaStep({ index, title, formula, substitution, note, tone = 'default' }: FormulaStepProps) {
  const subs = substitution === undefined ? [] : Array.isArray(substitution) ? substitution : [substitution];
  return (
    <Steady
      className={clsx(
        'formula-block rounded-lg border px-3 py-2',
        tone === 'good' && 'border-emerald-500/30 bg-emerald-500/[0.04]',
        tone === 'bad' && 'border-rose-500/40 bg-rose-500/[0.05]',
        tone === 'default' && 'border-slate-200 dark:border-white/10',
      )}
    >
      <div className="flex items-baseline gap-2 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
        {index !== undefined && (
          <span className="rounded bg-slate-900/5 px-1.5 py-0.5 tabular-nums text-[11.5px] text-slate-500 dark:bg-white/10 dark:text-slate-400">
            {index}
          </span>
        )}
        <span><MathText>{title}</MathText></span>
      </div>
      <Katex tex={formula} block className="text-[13px] text-slate-700 dark:text-slate-200" />
      {subs.map((tex, i) => (
        <Katex key={i} tex={tex} block className="text-[12.5px] text-slate-600 dark:text-slate-300" />
      ))}
      {note && <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600 dark:text-slate-300"><MathText>{note}</MathText></p>}
    </Steady>
  );
}

export function PassBadge({ pass, labels = ['Đạt', 'Không đạt'] }: { pass: boolean; labels?: [string, string] }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold',
        pass
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
      )}
    >
      {pass ? <Check aria-hidden className="size-3" /> : <X aria-hidden className="size-3" />}
      {pass ? labels[0] : labels[1]}
    </span>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <h3 className="min-w-0 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"><MathText>{children}</MathText></h3>
      {aside}
    </div>
  );
}
