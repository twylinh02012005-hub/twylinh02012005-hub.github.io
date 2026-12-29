import { createBrowserRouter, Navigate } from 'react-router';
import { CrashPage } from '../components/layout/CrashPage';
import { MainLayout } from '../layouts/MainLayout';
import { WorkspaceRoute } from './WorkspaceRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <WorkspaceRoute /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
