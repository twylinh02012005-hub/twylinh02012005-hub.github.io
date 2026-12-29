import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useRunning } from '../../hooks/useCalmStowage';

/**
 * Khung không co lại khi cẩu đang làm hàng: chữ bên trong lúc một dòng lúc hai dòng thì phần nằm dưới vẫn đứng yên.
 * Làm xong thì khung trở về đúng chiều cao của nội dung.
 */
export function Steady({ className = 'grid', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const running = useRunning();
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || !running) return;
    let [width, tallest] = [0, 0];
    const observer = new ResizeObserver(() => {
      // Khung đổi bề rộng thì chữ ngắt dòng khác đi, phải đo lại từ đầu.
      if (box.offsetWidth !== width) {
        width = box.offsetWidth;
        tallest = 0;
        box.style.minHeight = '';
      }
      if (box.offsetHeight <= tallest) return;
      tallest = box.offsetHeight;
      box.style.minHeight = `${tallest}px`;
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
      box.style.minHeight = '';
    };
  }, [running]);
  return <div ref={ref} className={className}>{children}</div>;
}
