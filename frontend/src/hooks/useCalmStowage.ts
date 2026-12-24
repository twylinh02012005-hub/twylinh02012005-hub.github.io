import { startTransition, useEffect, useState } from 'react';
import { store } from '../app/store';
import type { DossierState } from '../features/dossier/dossierSlice';
import type { StowageState } from '../features/stowage/stowageSlice';

/** Trong lúc cẩu làm cả loạt, bảng đổi cùng lúc với kết quả tính mới; quá thời gian này thì đổi luôn, không chờ nữa. */
const MAX_WAIT_MS = 2000;

interface Shown { stowage: StowageState; dossier: DossierState }
const read = (): Shown => {
  const { stowage, dossier } = store.getState();
  return { stowage, dossier };
};

// Bản chụp dùng chung cho mọi bảng, nên hàng và kết quả tính trên màn hình luôn đổi cùng một lần vẽ.
let shown = read();
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** `urgent`: người dùng đang bấm hoặc kéo, phải thấy ngay. Còn lại React chia nhỏ việc vẽ giữa các khung hình 3D. */
function flush(urgent: boolean): void {
  clearTimeout(timer);
  timer = undefined;
  shown = read();
  const notify = () => listeners.forEach((listener) => listener());
  if (urgent) notify();
  else startTransition(notify);
}

store.subscribe(() => {
  const next = read();
  const changed = (Object.keys(next.stowage) as (keyof StowageState)[]).filter((key) => next.stowage[key] !== shown.stowage[key]);
  // Hàng, lượt cẩu và thông báo tự đổi theo cẩu và đồng hồ; các mục khác chỉ đổi khi người dùng thao tác.
  if (changed.some((key) => key !== 'containers' && key !== 'lift' && key !== 'notice')) return flush(true);
  if (next.dossier !== shown.dossier) return flush(false);
  // Thông báo có thành phần riêng đọc thẳng store, không bảng nào cần vẽ lại.
  if (changed.every((key) => key === 'notice')) return;
  const [before, after] = [shown.stowage.lift, next.stowage.lift];
  if (before?.bulk && after?.bulk && before.paused === after.paused) timer ??= setTimeout(() => flush(false), MAX_WAIT_MS);
  else flush(false);
});

function useShown<K extends keyof Shown>(key: K): Shown[K] {
  const [value, setValue] = useState(() => shown[key]);
  useEffect(() => {
    const sync = () => setValue(() => shown[key]);
    sync();
    listeners.add(sync);
    return () => { listeners.delete(sync); };
  }, [key]);
  return value;
}

/** Trạng thái xếp dỡ cho các bảng: thao tác của người dùng hiện ngay, hàng do cẩu xếp cả loạt hiện theo nhịp. */
export const useCalmStowage = (): StowageState => useShown('stowage');
/** Kết quả tính cho các bảng, cùng bản chụp với `useCalmStowage`. */
export const useCalmDossier = (): DossierState => useShown('dossier');
