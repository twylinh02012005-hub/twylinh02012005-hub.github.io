import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { updateUi, type UiState } from '../features/ui/uiSlice';

/** Đọc và ghi một mục trong `ui`, cú pháp như useState; component chỉ vẽ lại khi đúng mục đó đổi. */
export function useUi<K extends keyof UiState>(key: K): [UiState[K], (value: UiState[K]) => void] {
  const dispatch = useAppDispatch();
  const value = useAppSelector((state) => state.ui[key]);
  const set = useCallback((next: UiState[K]) => { dispatch(updateUi({ [key]: next })); }, [dispatch, key]);
  return [value, set];
}
