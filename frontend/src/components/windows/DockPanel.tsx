import { PictureInPicture2, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { WINDOW_DOCK_ZONE_ID, windowCatalog } from '../../features/windows/windowCatalog';
import {
  closeWindow,
  focusWindow,
  selectDockedWindows,
  undockWindow,
  type WindowInstance,
} from '../../features/windows/windowsSlice';
import { usePresenceList } from '../../hooks/usePresence';
import { LazyBoundary } from '../ui/LazyBoundary';
import { windowRegistry } from './windowRegistry';

const idOf = ({ id }: WindowInstance) => id;

/** Panel phải trong khu vực 3D chứa các cửa sổ đã dock; kèm vùng thả để kéo cửa sổ nổi vào dock. */
export function DockPanel() {
  const shown = usePresenceList(useAppSelector(selectDockedWindows), idOf);
  const entities = useAppSelector((state) => state.windows.entities);
  // Cửa sổ được tách ra thì hiện ngay ở chỗ mới; cửa sổ đang đóng giữ nguyên chỗ cũ trong cột.
  const docked = shown.filter(({ item, leaving }) => !leaving || !entities[item.id].open)
    .sort((a, b) => a.item.dockedAt - b.item.dockedAt);
  const width = docked.length
    ? Math.min(560, Math.max(340, ...docked.map(({ item }) => windowCatalog[item.id].width)))
    : 0;

  return (
    <>
      <div
        id={WINDOW_DOCK_ZONE_ID}
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 z-30 w-10"
      />
      {docked.length > 0 && (
        <div
          data-window-dock-panel
          style={{ width: `min(${width}px, calc(100% - 16px))` }}
          className="absolute inset-y-0 right-0 z-30 flex flex-col gap-2 overflow-y-auto border-l border-slate-200 bg-white/95 p-2 shadow-2xl shadow-slate-950/20 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/95"
        >
          {docked.map(({ item, leaving }) => (
            <DockedWindow key={item.id} instance={item} leaving={leaving} />
          ))}
        </div>
      )}
    </>
  );
}

function DockedWindow({ instance, leaving }: { instance: WindowInstance; leaving: boolean }) {
  const dispatch = useAppDispatch();
  const descriptor = windowCatalog[instance.id];
  const Content = windowRegistry[instance.id];

  return (
    <section
      role="dialog"
      aria-label={descriptor.title}
      aria-hidden={leaving || undefined}
      inert={leaving}
      onPointerDown={() => dispatch(focusWindow(instance.id))}
      className={(leaving ? 'fx-dock-out' : 'fx-dock-in') + " flex shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900"}
    >
      <header className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-3.5 py-2.5 dark:border-white/10">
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
            aria-label={`Tách ${descriptor.title} thành cửa sổ nổi`}
            title="Tách thành cửa sổ nổi"
            onClick={() => dispatch(undockWindow(instance.id))}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <PictureInPicture2 className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Đóng ${descriptor.title}`}
            title="Đóng"
            onClick={() => dispatch(closeWindow(instance.id))}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>
      <div className="min-h-0 overflow-x-auto p-3.5">
        <LazyBoundary><Content /></LazyBoundary>
      </div>
    </section>
  );
}
