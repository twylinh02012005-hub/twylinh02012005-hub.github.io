import { PanelRight, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useAppDispatch } from '../../app/hooks';
import { windowCatalog } from '../../features/windows/windowCatalog';
import {
  closeWindow,
  dockWindow,
  focusWindow,
  type WindowInstance,
} from '../../features/windows/windowsSlice';
import { useWindowDrag } from '../../hooks/useWindowDrag';
import { windowRegistry } from './windowRegistry';

export interface FloatingWindowProps {
  instance: WindowInstance;
}

export function FloatingWindow({ instance }: FloatingWindowProps) {
  const dispatch = useAppDispatch();
  const descriptor = windowCatalog[instance.id];
  const { onPointerDown } = useWindowDrag(instance.id, { x: instance.x, y: instance.y });
  const Content = windowRegistry[instance.id];

  return createPortal(
    <section
      role="dialog"
      aria-label={descriptor.title}
      onPointerDown={() => dispatch(focusWindow(instance.id))}
      style={{
        left: instance.x,
        top: instance.y,
        width: descriptor.width,
        maxWidth: 'calc(100vw - 16px)',
        zIndex: instance.z,
      }}
      className="fixed flex max-h-[min(82vh,760px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-950/25 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/95"
    >
      <header
        onPointerDown={onPointerDown}
        className="flex cursor-move select-none items-start justify-between gap-3 border-b border-slate-200/80 px-3.5 py-2.5 dark:border-white/10"
      >
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {descriptor.title}
          </h2>
          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
            {descriptor.subtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-window-control
            aria-label={`Ghim ${descriptor.title} vào panel`}
            title="Ghim vào panel"
            onClick={() => dispatch(dockWindow(instance.id))}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <PanelRight className="size-4" />
          </button>
          <button
            type="button"
            data-window-control
            aria-label={`Đóng ${descriptor.title}`}
            onClick={() => dispatch(closeWindow(instance.id))}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        <Content />
      </div>
    </section>,
    document.body,
  );
}
