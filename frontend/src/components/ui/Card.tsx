import clsx from 'clsx';
import type { ReactNode } from 'react';
import { panel } from '../../theme/tokens';

export interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Card({ title, subtitle, actions, children, className, bodyClassName }: CardProps) {
  return (
    <section className={clsx('overflow-hidden rounded-xl backdrop-blur', panel, className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-slate-200/70 px-3.5 py-2.5 dark:border-white/10">
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </header>
      )}
      <div className={clsx('p-3.5', bodyClassName)}>{children}</div>
    </section>
  );
}
