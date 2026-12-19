import { Outlet } from 'react-router-dom';
import { Inspector } from '../components/layout/Inspector';
import { Sidebar } from '../components/layout/Sidebar';
import { Toolbar } from '../components/layout/Toolbar';
import { DockPanel } from '../components/windows/DockPanel';
import { WindowLayer } from '../components/windows/WindowLayer';

export function MainLayout() {
  return (
    <div className="grid h-screen grid-rows-[auto_1fr] grid-cols-1 overflow-hidden bg-slate-100 text-slate-900 lg:grid-cols-[280px_minmax(0,1fr)_340px] dark:bg-[#070d17] dark:text-slate-100">
      <Toolbar />
      <Sidebar />
      <main className="relative col-start-1 row-start-2 min-h-0 min-w-0 lg:col-start-2">
        <Outlet />
        <DockPanel />
      </main>
      <Inspector />
      <WindowLayer />
    </div>
  );
}
