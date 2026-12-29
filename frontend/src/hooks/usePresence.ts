import { useEffect, useMemo, useState } from 'react';

/** Đóng lâu hơn hiệu ứng `--dur-fast` (120 ms) một chút để hiệu ứng chạy hết rồi mới gỡ. */
const LEAVE_MS = 150;

/** Các mục đã biến mất khỏi `next` nhưng còn phải hiện để chạy hiệu ứng đóng; mục quay lại thì bỏ khỏi danh sách này. */
export function leavingItems<T>(previous: readonly T[], next: readonly T[], leaving: readonly T[], keyOf: (item: T) => unknown): T[] {
  const present = new Set(next.map(keyOf));
  const kept = [...leaving, ...previous].filter((item) => !present.has(keyOf(item)));
  return [...new Map(kept.map((item) => [keyOf(item), item])).values()];
}

/**
 * Giữ mục vừa mất thêm một nhịp với `leaving: true` để chạy hiệu ứng đóng.
 * `items` và `keyOf` phải giữ nguyên tham chiếu khi không đổi (kết quả của selector có nhớ).
 */
export function usePresenceList<T>(items: readonly T[], keyOf: (item: T) => unknown): { item: T; leaving: boolean }[] {
  const [previous, setPrevious] = useState(items);
  const [leaving, setLeaving] = useState<readonly T[]>([]);
  if (previous !== items) {
    setPrevious(items);
    const next = leavingItems(previous, items, leaving, keyOf);
    if (next.length || leaving.length) setLeaving(next);
  }
  useEffect(() => {
    if (!leaving.length) return;
    const timer = setTimeout(() => setLeaving([]), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  return [...items.map((item) => ({ item, leaving: false })), ...leaving.map((item) => ({ item, leaving: true }))];
}

const ONLY = () => 0;

/** Như `usePresenceList` cho một mục có thể trống. */
export function usePresence<T>(value: T | null): { item: T; leaving: boolean } | null {
  const items = useMemo(() => (value === null ? [] : [value]), [value]);
  return usePresenceList(items, ONLY)[0] ?? null;
}
