import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { useUi } from './useUi';

const MIN_HEIGHT = 44;
/** Phần phía trên bảng luôn chừa lại cho khung 3D (px). */
const KEEP_ABOVE = 160;

/** Kéo mép trên của bảng để đổi chiều cao. `height` null: chiều cao mặc định theo tab. */
export function useDockResize(panelRef: RefObject<HTMLElement | null>) {
  const [height, setHeight] = useUi('dockHeight');
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);
  const end = () => { drag.current = null; };
  return {
    height,
    reset: () => setHeight(null),
    handlers: {
      onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!panelRef.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { startY: event.clientY, startHeight: panelRef.current.getBoundingClientRect().height };
      },
      onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!drag.current) return;
        const max = Math.max(KEEP_ABOVE, window.innerHeight - KEEP_ABOVE);
        const next = drag.current.startHeight - (event.clientY - drag.current.startY);
        setHeight(Math.round(Math.min(max, Math.max(MIN_HEIGHT, next))));
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}
