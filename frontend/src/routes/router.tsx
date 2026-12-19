import { createBrowserRouter, Navigate } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { WorkspacePage } from '../pages/WorkspacePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <WorkspacePage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
