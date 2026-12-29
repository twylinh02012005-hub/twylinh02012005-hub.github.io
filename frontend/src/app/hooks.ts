import { useDispatch, useSelector, useStore } from 'react-redux';
import type { AppDispatch, AppStore, RootState } from './store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
/** Cho phần chạy ngoài nhịp vẽ của React (cảnh 3D, bộ tính): đọc thẳng store, không vẽ lại theo state. */
export const useAppStore = useStore.withTypes<AppStore>();
