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
          <span className={clsx('font-mono text-sm font-semibold tabular-nums', tones[tone])}>
            {value}
            {unit && (
              <span className="ml-1 text-[10px] font-normal text-slate-400 dark:text-slate-500">
                {unit}
              </span>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
