import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { MouseEventHandler, PointerEventHandler, ReactNode } from 'react';
import type { WindowDescriptor } from '../../features/windows/windowCatalog';

/** Nút trên thanh tiêu đề cửa sổ. `data-window-control` để bấm nút không bị hiểu là kéo cửa sổ. */
export function WindowButton({ icon: Icon, label, title, onClick }: { icon: LucideIcon; label: string; title?: string; onClick: () => void }) {
  return (
    <button type="button" data-window-control aria-label={label} title={title} onClick={onClick}
      className="rounded-md p-1 text-slate-600 dark:text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 dark:hover:bg-white/10 dark:hover:text-white">
      <Icon className="size-4" />
    </button>
  );
}

/** Thanh tiêu đề chung cho cửa sổ nổi và cửa sổ đã ghim. `children`: các nút bên phải. */
export function WindowHeader({ descriptor, movable = false, onPointerDown, onDoubleClick, children }: {
  descriptor: WindowDescriptor;
  movable?: boolean;
  onPointerDown?: PointerEventHandler<HTMLElement>;
  onDoubleClick?: MouseEventHandler<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <header onPointerDown={onPointerDown} onDoubleClick={onDoubleClick}
      className={clsx('flex items-start justify-between gap-3 border-b border-slate-200/80 px-3.5 py-2.5 dark:border-white/10',
        onDoubleClick && 'select-none', movable && 'cursor-move touch-none')}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{descriptor.title}</h2>
        <p className="mt-0.5 truncate text-[12px] text-slate-600 dark:text-slate-300" title={descriptor.subtitle}>{descriptor.subtitle}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </header>
  );
}
