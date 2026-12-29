import { useEffect, useRef, type RefObject } from 'react';

/** Chừa chỗ cho hàng tiêu đề dính ở đầu bảng. */
const HEADER_PX = 32;

/**
 * Cuộn khung để thấy phần tử có `data-active`, mỗi khi `active` đổi. Chỉ cuộn chính khung này,
 * không kéo theo trang hay cửa sổ bên ngoài như scrollIntoView.
 */
export function useRevealActive<T extends HTMLElement>(active?: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const box = ref.current;
    const item = box?.querySelector('[data-active]');
    if (!box || !item) return;
    const outer = box.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    if (inner.left < outer.left || inner.right > outer.right) box.scrollLeft += (inner.left + inner.right - outer.left - outer.right) / 2;
    if (inner.top < outer.top + HEADER_PX || inner.bottom > outer.bottom) box.scrollTop += (inner.top + inner.bottom - outer.top - outer.bottom) / 2;
  }, [active]);
  return ref;
}
