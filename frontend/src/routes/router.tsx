import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { CrashPage } from '../components/layout/CrashPage';
import { MainLayout } from '../layouts/MainLayout';

// Kéo theo three.js và phần dựng tàu, nên tải sau khi khung trang đã hiện.
const WorkspacePage = lazy(() => import('../pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <WorkspacePage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
