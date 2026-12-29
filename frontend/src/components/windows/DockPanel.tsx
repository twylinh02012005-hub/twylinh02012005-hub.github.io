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
import { WindowBody } from './WindowBody';
import { WindowButton, WindowHeader } from './WindowHeader';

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
          className="absolute inset-y-0 right-0 z-30 flex flex-col gap-2 overflow-y-auto border-l border-slate-200 bg-white p-2 shadow-2xl shadow-slate-950/20 dark:border-white/10 dark:bg-slate-900"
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

  return (
    <section
      role="dialog"
      aria-label={descriptor.title}
      aria-hidden={leaving || undefined}
      inert={leaving}
      onPointerDown={() => dispatch(focusWindow(instance.id))}
      className={(leaving ? 'fx-dock-out' : 'fx-dock-in') + " flex shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900"}
    >
      <WindowHeader descriptor={descriptor}>
        <WindowButton icon={PictureInPicture2} label={`Tách ${descriptor.title} thành cửa sổ nổi`} title="Tách thành cửa sổ nổi" onClick={() => dispatch(undockWindow(instance.id))} />
        <WindowButton icon={X} label={`Đóng ${descriptor.title}`} title="Đóng" onClick={() => dispatch(closeWindow(instance.id))} />
      </WindowHeader>
      <div className="min-h-0 overflow-x-auto p-3.5">
        <WindowBody id={instance.id} />
      </div>
    </section>
  );
}
