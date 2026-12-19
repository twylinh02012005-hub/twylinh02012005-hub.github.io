import clsx from 'clsx';
import type { ReactNode } from 'react';
import { mutedText } from '../../theme/tokens';

export interface FieldProps {
  label: ReactNode;
  value?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Field({ label, value, hint, children, className }: FieldProps) {
  return (
    <div className={clsx('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
        {value !== undefined && (
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {value}
          </span>
        )}
      </div>
      {children}
      {hint && <p className={clsx('text-[11px] leading-snug', mutedText)}>{hint}</p>}
    </div>
  );
}
