import { useEffect } from 'react';
import { useAppDispatch } from '../app/hooks';
import { followSelection } from '../features/ui/uiSlice';
import { useCalmStowage } from './useCalmStowage';

/** Sơ đồ bay chuyển theo container đang chọn, kể cả container còn chờ cẩu. */
export function useFollowSelection(): void {
  const dispatch = useAppDispatch();
  const { containers, lift, selectedId } = useCalmStowage();
  const focused = containers.find((c) => c.id === selectedId) ?? lift?.queue.find((c) => c.id === selectedId);
  const id = focused?.id;
  const bay = focused?.bay;
  // Chạy cả khi bảng vừa hiện lại; reducer bỏ qua nếu vẫn là container cũ.
  useEffect(() => {
    dispatch(followSelection(id === undefined || bay === undefined ? null : { id, bay }));
  }, [id, bay, dispatch]);
}
