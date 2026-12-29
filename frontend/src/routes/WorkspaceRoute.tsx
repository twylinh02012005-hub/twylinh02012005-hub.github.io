import { lazy } from 'react';

/** Kéo theo three.js và phần dựng tàu, nên tải sau khi khung trang đã hiện. */
export const WorkspaceRoute = lazy(() => import('../pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));
