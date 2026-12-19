import clsx from 'clsx';
import type { ButtonHTMLAttributes } from 'react';
import { focusRing } from '../../theme/tokens';

export type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'subtle';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 shadow-sm',
  ghost:
    'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
  outline:
    'border border-slate-300 text-slate-700 hover:border-cyan-500/60 hover:bg-cyan-500/10 dark:border-white/15 dark:text-slate-200',
  subtle:
    'bg-slate-900/5 text-slate-700 hover:bg-slate-900/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-9 px-3.5 text-sm',
};

export function Button({
  variant = 'subtle',
  size = 'md',
  active = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
        focusRing,
        variants[variant],
        sizes[size],
        active && 'ring-1 ring-cyan-500/60 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
        className,
      )}
      {...props}
    />
  );
}
