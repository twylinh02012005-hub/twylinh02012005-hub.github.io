import { useSyncExternalStore } from 'react';

/** Điện thoại nằm ngang: hẹp hơn mức hiện hai cột bên và quá thấp để vừa có khung 3D vừa có bảng dưới. Khớp biến thể `short` trong CSS. */
const query = window.matchMedia('(max-width: 1023.98px) and (max-height: 540px)');

const subscribe = (notify: () => void) => {
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

export const useShortScreen = (): boolean => useSyncExternalStore(subscribe, () => query.matches);
