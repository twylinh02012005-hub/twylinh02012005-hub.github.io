import { memo } from 'react';
import type { WindowId } from '../../features/windows/windowCatalog';
import { LazyBoundary } from '../ui/LazyBoundary';
import { windowRegistry } from './windowRegistry';

/** Nội dung cửa sổ. Có `memo` nên kéo, ghim hay phóng to khung bên ngoài không làm vẽ lại bảng và đồ thị bên trong. */
export const WindowBody = memo(function WindowBody({ id }: { id: WindowId }) {
  const Content = windowRegistry[id];
  return <LazyBoundary><Content /></LazyBoundary>;
});
