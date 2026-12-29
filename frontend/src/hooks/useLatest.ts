import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Ref luôn giữ giá trị của lần vẽ gần nhất, cho hàm xử lý sự kiện và vòng lặp khung hình đọc. Ghi sau khi vẽ nên không đụng tới ref trong lúc vẽ. */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => { ref.current = value; });
  return ref;
}
