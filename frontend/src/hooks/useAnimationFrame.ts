import { useEffect, useRef } from 'react';

/** Vòng lặp requestAnimationFrame có delta giới hạn, tự huỷ khi inactive/unmount. */
export function useAnimationFrame(callback: (delta: number) => void, active = true): void {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      // Khung đầu có thể mang mốc thời gian sớm hơn `last`; bước âm sẽ làm hoạt cảnh chạy ngược.
      const delta = Math.min(Math.max((now - last) / 1000, 0), 0.05);
      last = now;
      callbackRef.current(delta);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}
