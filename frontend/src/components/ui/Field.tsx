import clsx from 'clsx';
import type { ReactNode } from 'react';
import { mutedText } from '../../theme/tokens';
import { MathText } from '../math/MathText';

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
        <span className="font-medium text-slate-600 dark:text-slate-300"><MathText>{label}</MathText></span>
        {value !== undefined && (
          <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            <MathText>{value}</MathText>
          </span>
        )}
      </div>
      {children}
      {hint && <p className={clsx('text-[11px] leading-snug', mutedText)}><MathText>{hint}</MathText></p>}
    </div>
  );
}
