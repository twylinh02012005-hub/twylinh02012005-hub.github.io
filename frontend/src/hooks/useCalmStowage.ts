import { startTransition, useEffect, useState } from 'react';
import { useAppStore } from '../app/hooks';
import type { AppStore } from '../app/store';
import type { DossierState } from '../features/dossier/dossierSlice';
import type { StowageState } from '../features/stowage/stowageSlice';

/** Trong lúc cẩu làm cả loạt, bảng đổi cùng lúc với kết quả tính mới; quá thời gian này thì đổi luôn, không chờ nữa. */
const MAX_WAIT_MS = 2000;

const BY_ITSELF: ReadonlySet<keyof StowageState> = new Set(['containers', 'lift', 'lastRun', 'notice']);

export interface Shown { stowage: StowageState; dossier: DossierState }

interface CalmView {
  read: () => Shown;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Bản chụp dùng chung cho mọi bảng, nên hàng và kết quả tính trên màn hình luôn đổi cùng một lần vẽ. Trong lúc cẩu làm
 * cả loạt, hàng lấy đúng của lúc kết quả được tính, vì cẩu đã hạ thêm vài container trong khi bộ tính đang chạy.
 */
function createCalmView(store: Pick<AppStore, 'getState' | 'subscribe'>): CalmView {
  const read = (): Shown => {
    const { stowage, dossier } = store.getState();
    return { stowage, dossier };
  };
  /** Trạng thái hàng ứng với mỗi danh sách container đã gặp trong lượt cẩu. */
  const seen = new WeakMap<object, StowageState>();
  const matched = ({ stowage, dossier }: Shown): Shown => {
    const { lift } = stowage;
    const then = lift?.bulk && dossier.containers ? seen.get(dossier.containers) : undefined;
    if (!lift || !then?.lift || then.opCounter !== stowage.opCounter
      || then.lift.paused !== lift.paused || !!then.lift.viewing !== !!lift.viewing) return { stowage, dossier };
    return { stowage: { ...stowage, containers: then.containers, lift: then.lift }, dossier };
  };
  let shown = read();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  /**
   * `urgent`: người dùng đang bấm hoặc kéo, phải thấy ngay. Còn lại React chia nhỏ việc vẽ giữa các khung hình 3D.
   * `late`: bộ tính chưa trả lời, hiện hàng mới nhất.
   */
  function flush(urgent: boolean, late = false): void {
    clearTimeout(timer);
    timer = undefined;
    shown = late ? read() : matched(read());
    const notify = () => listeners.forEach((listener) => listener());
    if (urgent) notify();
    else startTransition(notify);
  }

  store.subscribe(() => {
    const next = read();
    if (next.stowage.lift?.bulk) seen.set(next.stowage.containers, next.stowage);
    const changed = (Object.keys(next.stowage) as (keyof StowageState)[]).filter((key) => next.stowage[key] !== shown.stowage[key]);
    // Những mục này tự đổi theo cẩu và đồng hồ; các mục khác chỉ đổi khi người dùng thao tác.
    if (changed.some((key) => !BY_ITSELF.has(key))) return flush(true);
    if (next.dossier !== shown.dossier) return flush(false);
    // Thông báo có thành phần riêng đọc thẳng store, không bảng nào cần vẽ lại.
    if (changed.every((key) => key === 'notice')) return;
    const [before, after] = [shown.stowage.lift, next.stowage.lift];
    if (before?.bulk && after?.bulk && before.paused === after.paused) timer ??= setTimeout(() => flush(false, true), MAX_WAIT_MS);
    else flush(false);
  });

  return {
    read: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

const views = new WeakMap<AppStore, CalmView>();
/** Mỗi store một bản chụp, dựng ở lần dùng đầu tiên. */
export function calmView(store: AppStore): CalmView {
  let view = views.get(store);
  if (!view) views.set(store, view = createCalmView(store));
  return view;
}

/** Một phần của bản chụp; phần đó không đổi thì nơi dùng không vẽ lại. `select` phải là hàm khai báo ngoài component. */
export function useCalm<T>(select: (shown: Shown) => T): T {
  const view = calmView(useAppStore());
  const [value, setValue] = useState(() => select(view.read()));
  useEffect(() => {
    const sync = () => setValue(() => select(view.read()));
    sync();
    return view.subscribe(sync);
  }, [view, select]);
  return value;
}

const stowageOf = (shown: Shown) => shown.stowage;
const dossierOf = (shown: Shown) => shown.dossier;
const runningOf = ({ stowage: { lift } }: Shown) => !!lift?.bulk;

/** Trạng thái xếp dỡ cho các bảng: thao tác của người dùng hiện ngay, hàng do cẩu xếp cả loạt hiện theo nhịp. */
export const useCalmStowage = (): StowageState => useCalm(stowageOf);
/** Kết quả tính cho các bảng, cùng bản chụp với `useCalmStowage`. */
export const useCalmDossier = (): DossierState => useCalm(dossierOf);
/** Cẩu đang làm cả loạt, số liệu đổi liên tục. */
export const useRunning = (): boolean => useCalm(runningOf);
