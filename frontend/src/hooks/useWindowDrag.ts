import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useAppDispatch } from '../app/hooks';
import { focusWindow, moveWindow } from '../features/windows/windowsSlice';
import type { WindowId } from '../features/windows/windowCatalog';

/** Kéo cửa sổ bằng pointer events, gộp cập nhật theo requestAnimationFrame. */
export function useWindowDrag(id: WindowId, position: { x: number; y: number }) {
  const dispatch = useAppDispatch();
  const frame = useRef<number | null>(null);
  const next = useRef(position);
  const positionRef = useRef(position);
  positionRef.current = position;

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      if ((event.target as HTMLElement).closest('[data-window-control]')) return;

      event.preventDefault();
      dispatch(focusWindow(id));

      const startX = event.clientX;
      const startY = event.clientY;
      const originX = positionRef.current.x;
      const originY = positionRef.current.y;

      const handleMove = (moveEvent: PointerEvent) => {
        next.current = {
          x: originX + moveEvent.clientX - startX,
          y: originY + moveEvent.clientY - startY,
        };
        if (frame.current !== null) return;
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          dispatch(moveWindow({ id, x: next.current.x, y: next.current.y }));
        });
      };

      const handleUp = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        if (frame.current !== null) {
          cancelAnimationFrame(frame.current);
          frame.current = null;
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp, { once: true });
    },
    [dispatch, id],
  );

  return { onPointerDown };
}
