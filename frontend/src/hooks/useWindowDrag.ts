import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useAppDispatch } from '../app/hooks';
import { dockWindow, focusWindow, moveWindow } from '../features/windows/windowsSlice';
import { useLatest } from './useLatest';
import { WINDOW_DOCK_EDGE_PX, WINDOW_DOCK_ZONE_ID, type WindowId } from '../features/windows/windowCatalog';

/** Kéo cửa sổ bằng pointer events, gộp cập nhật theo requestAnimationFrame. */
export function useWindowDrag(id: WindowId, position: { x: number; y: number }) {
  const dispatch = useAppDispatch();
  const frame = useRef<number | null>(null);
  const next = useRef(position);
  const positionRef = useLatest(position);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      if ((event.target as HTMLElement).closest('[data-window-control]')) return;

      event.preventDefault();
      dispatch(focusWindow(id));

      const startX = event.clientX;
      const startY = event.clientY;
      // Cửa sổ có thể đang bị giữ lại trong màn hình, nên lấy chỗ đang vẽ thay vì vị trí đã lưu.
      const shown = event.currentTarget.closest('[role="dialog"]')?.getBoundingClientRect();
      const originX = shown?.left ?? positionRef.current.x;
      const originY = shown?.top ?? positionRef.current.y;
      next.current = { x: originX, y: originY };
      // Mép phải khu vực 3D là vùng thả để dock cửa sổ vào panel.
      const mainRect = document.querySelector('main')?.getBoundingClientRect() ?? null;
      const overDock = { current: false };
      const paintDockZone = (active: boolean) => {
        const zone = document.getElementById(WINDOW_DOCK_ZONE_ID);
        if (zone) {
          zone.style.background = active ? 'rgba(8, 145, 178, 0.35)' : 'transparent';
          zone.style.borderLeft = active ? '2px solid rgba(8, 145, 178, 0.9)' : 'none';
        }
        const panel = document.querySelector<HTMLElement>('[data-window-dock-panel]');
        if (panel) panel.style.outline = active ? '2px solid rgba(8, 145, 178, 0.8)' : '';
      };

      const handleMove = (moveEvent: PointerEvent) => {
        next.current = {
          x: originX + moveEvent.clientX - startX,
          y: originY + moveEvent.clientY - startY,
        };
        overDock.current = Boolean(
          mainRect &&
            moveEvent.clientX >= mainRect.right - WINDOW_DOCK_EDGE_PX &&
            moveEvent.clientX <= mainRect.right &&
            moveEvent.clientY >= mainRect.top &&
            moveEvent.clientY <= mainRect.bottom,
        );
        paintDockZone(overDock.current);
        if (frame.current !== null) return;
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          dispatch(moveWindow({ id, x: next.current.x, y: next.current.y }));
        });
      };

      const handleUp = (upEvent: PointerEvent) => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        paintDockZone(false);
        if (frame.current !== null) {
          cancelAnimationFrame(frame.current);
          frame.current = null;
        }
        // Trình duyệt cắt ngang cú kéo (cuộc gọi tới, cử chỉ hệ thống): để cửa sổ ở chỗ đang đứng, không ghim.
        if (overDock.current && upEvent.type !== 'pointercancel') {
          dispatch(dockWindow(id));
        } else {
          dispatch(moveWindow({ id, x: next.current.x, y: next.current.y }));
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
    },
    [dispatch, id, positionRef],
  );

  return { onPointerDown };
}
