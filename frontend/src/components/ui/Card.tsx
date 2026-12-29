import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { panel } from '../../theme/tokens';

export interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Hiện nút bung/thu gọn phần thân card. */
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** Header một dòng (tiêu đề + phụ đề cạnh nhau), padding nhỏ. */
  compact?: boolean;
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
  collapsible = false,
  defaultCollapsed = false,
  compact = false,
}: CardProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const bodyId = useId();
  const showBody = !collapsible || !collapsed;

  return (
    <section className={clsx('overflow-hidden rounded-xl backdrop-blur', panel, className)}>
      {(title || actions || collapsible) && (
        <header
          className={clsx(
            'flex justify-between gap-2',
            compact ? 'items-center px-3 py-1.5' : 'items-start px-3.5 py-2.5',
            showBody && 'border-b border-slate-200/70 dark:border-white/10',
          )}
        >
          <div className={clsx('min-w-0', compact && 'flex items-baseline gap-2')}>
            {title && (
              <h2 className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                className={clsx(
                  'truncate text-[12px] text-slate-600 dark:text-slate-300',
                  !compact && 'mt-0.5',
                )}
              >
                {subtitle}
              </p>
            )}
          </div>
          {(actions || collapsible) && (
            <div className="flex shrink-0 items-center gap-1">
              {actions}
              {collapsible && (
                <button
                  type="button"
                  onClick={() => setCollapsed((value) => !value)}
                  aria-expanded={!collapsed}
                  aria-controls={bodyId}
                  aria-label={collapsed ? 'Bung ra' : 'Thu gọn'}
                  title={collapsed ? 'Bung ra' : 'Thu gọn'}
                  className="rounded-md p-1 text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <ChevronDown
                    className={clsx('size-4 transition-transform', collapsed && '-rotate-90')}
                  />
                </button>
              )}
            </div>
          )}
        </header>
      )}
      {showBody && (
        <div id={bodyId} className={clsx(compact ? 'px-3 py-2' : 'p-3', bodyClassName)}>
          {children}
        </div>
      )}
    </section>
  );
}
