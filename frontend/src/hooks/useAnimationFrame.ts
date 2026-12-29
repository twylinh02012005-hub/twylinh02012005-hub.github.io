import { useEffect, useRef } from 'react';

/** Khung hình trễ hơn mức này (s) là do trang vừa bị ẩn hoặc máy treo: phần dư bỏ qua, không chạy bù. */
const MAX_ELAPSED = 0.5;

/**
 * Vòng lặp requestAnimationFrame, tự huỷ khi inactive/unmount. `delta` có giới hạn, cho chuyển động không giật;
 * `elapsed` gần đúng thời gian thật, cho những việc phải xong đúng giờ dù máy vẽ chậm.
 */
export function useAnimationFrame(callback: (delta: number, elapsed: number) => void, active = true): void {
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
      const elapsed = Math.min(Math.max((now - last) / 1000, 0), MAX_ELAPSED);
      last = now;
      callbackRef.current(Math.min(elapsed, 0.05), elapsed);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}
