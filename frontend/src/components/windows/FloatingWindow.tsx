import clsx from 'clsx';
import { Maximize2, Minimize2, PanelRight, X } from 'lucide-react';
import { memo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch } from '../../app/hooks';
import { windowCatalog } from '../../features/windows/windowCatalog';
import {
  closeWindow,
  dockWindow,
  focusWindow,
  toggleMaximizeWindow,
  type WindowInstance,
} from '../../features/windows/windowsSlice';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useWindowDrag } from '../../hooks/useWindowDrag';
import { WindowBody } from './WindowBody';
import { WindowButton, WindowHeader } from './WindowHeader';

export interface FloatingWindowProps {
  instance: WindowInstance;
  /** Đã đóng, chỉ còn chạy hiệu ứng. */
  leaving?: boolean;
}

/** Khoảng hở tới mép màn hình và chiều cao nhỏ nhất của cửa sổ (px). */
const EDGE = 8;
const MIN_HEIGHT = 240;

/** Giữ cả cửa sổ trong màn hình, để thanh tiêu đề và nút đóng luôn bấm được trên điện thoại. */
const placeOnScreen = (x: number, y: number, width: number) => ({
  left: `clamp(${EDGE}px, ${x}px, max(${EDGE}px, 100vw - ${width + EDGE}px))`,
  top: `clamp(${EDGE}px, ${y}px, max(${EDGE}px, 100dvh - ${MIN_HEIGHT + EDGE}px))`,
  width,
  maxWidth: `calc(100vw - ${2 * EDGE}px)`,
  maxHeight: `min(82vh, 760px, max(${MIN_HEIGHT}px, 100dvh - ${y + EDGE}px))`,
});

/** Có `memo`: kéo một cửa sổ chỉ vẽ lại khung của chính nó. */
export const FloatingWindow = memo(function FloatingWindow({ instance, leaving = false }: FloatingWindowProps) {
  const dispatch = useAppDispatch();
  const descriptor = windowCatalog[instance.id];
  const { onPointerDown } = useWindowDrag(instance.id, { x: instance.x, y: instance.y });
  const { maximized } = instance;
  const [resized, setResized] = useState(false);
  const toggleMaximize = () => { setResized(true); dispatch(toggleMaximizeWindow(instance.id)); };

  // Esc thoát chế độ toàn màn hình.
  useEscapeKey(maximized, toggleMaximize);

  return createPortal(
    <section
      role="dialog"
      aria-label={descriptor.title}
      data-maximized={maximized || undefined}
      aria-hidden={leaving || undefined}
      inert={leaving}
      onPointerDown={() => dispatch(focusWindow(instance.id))}
      style={
        maximized
          ? { zIndex: instance.z }
          : { ...placeOnScreen(instance.x, instance.y, descriptor.width), zIndex: instance.z }
      }
      className={clsx(
        'group/window fixed flex flex-col',
        maximized && 'inset-2',
      )}
    >
      {/* Hiệu ứng đặt ở lớp trong: khung ngoài giữ đúng vị trí để kéo cửa sổ không bị lệch. */}
      <div className={clsx(
        'flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 dark:border-white/10 dark:bg-slate-900',
        leaving ? 'fx-window-out' : !resized ? 'fx-window-in' : maximized ? 'fx-window-resize' : 'fx-window-resize-back',
      )}>
      <WindowHeader
        descriptor={descriptor}
        movable={!maximized}
        onPointerDown={maximized ? undefined : onPointerDown}
        onDoubleClick={(event) => {
          if (!(event.target as HTMLElement).closest('[data-window-control]')) toggleMaximize();
        }}
      >
        <WindowButton icon={PanelRight} label={`Ghim ${descriptor.title} vào panel`} title="Ghim vào panel" onClick={() => dispatch(dockWindow(instance.id))} />
        <WindowButton icon={maximized ? Minimize2 : Maximize2} label={`${maximized ? 'Thu nhỏ' : 'Phóng to'} ${descriptor.title}`}
          title={maximized ? 'Thu nhỏ (Esc)' : 'Toàn màn hình'} onClick={toggleMaximize} />
        <WindowButton icon={X} label={`Đóng ${descriptor.title}`} title="Đóng" onClick={() => dispatch(closeWindow(instance.id))} />
      </WindowHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <WindowBody id={instance.id} />
      </div>
      </div>
    </section>,
    document.body,
  );
});
