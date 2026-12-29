import { useCallback } from 'react';
import { useAppDispatch, useAppStore } from '../app/hooks';
import { findSlot, noSlotReason } from '../features/stowage/slotFinder';
import { cargoAfterLoading, loadAt, setNewWeight, setNotice } from '../features/stowage/stowageSlice';
import { randomCargoWeight } from '../services/stowage';

/** Nút "Xếp một container": tự tìm chồng phù hợp nhất rồi xếp vào đó. */
export function useQuickLoad(): () => void {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  return useCallback(() => {
    const { stowage } = store.getState();
    if (stowage.lift?.kind === 'discharge') {
      dispatch(setNotice('Chờ cẩu dỡ xong trước khi xếp hàng mới.'));
      return;
    }
    const planned = { ...stowage, containers: cargoAfterLoading(stowage) };
    const slot = findSlot(planned);
    if (!slot) {
      dispatch(setNotice(noSlotReason(planned)));
      return;
    }
    if (stowage.randomWeight) dispatch(setNewWeight(randomCargoWeight()));
    dispatch(loadAt(slot));
  }, [dispatch, store]);
}
