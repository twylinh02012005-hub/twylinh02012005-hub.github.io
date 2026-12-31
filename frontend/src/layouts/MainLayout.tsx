import { Outlet } from 'react-router';
import { useAppSelector } from '../app/hooks';
import { Controls } from '../components/layout/console/Controls';
import { Readings } from '../components/layout/console/Readings';
import { QuickPanels } from '../components/layout/QuickControls';
import { Toolbar } from '../components/layout/Toolbar';
import { LazyBoundary } from '../components/ui/LazyBoundary';
import { Toast } from '../components/ui/Toast';
import { DockPanel } from '../components/windows/DockPanel';
import { WindowLayer } from '../components/windows/WindowLayer';
import { useShortScreen } from '../hooks/useShortScreen';

export function MainLayout() {
  const maximized = useAppSelector((state) => state.ui.viewerMaximized);
  const short = useShortScreen();
  return (
    <div className={maximized ? "grid h-dvh grid-rows-[auto_1fr] overflow-hidden bg-slate-100 dark:bg-slate-950 dark:text-white" : "grid h-dvh grid-rows-[auto_1fr] grid-cols-1 overflow-hidden bg-slate-100 text-slate-900 lg:grid-cols-[258px_minmax(0,1fr)_288px] dark:bg-[#070d17] dark:text-slate-100"}>
      <Toolbar />
      {!maximized && <div className="hidden lg:block min-h-0 overflow-y-auto border-r border-slate-200 dark:border-white/10"><Controls /></div>}
      <main style={{gridColumn: maximized ? 1 : undefined}} className="relative col-start-1 lg:col-start-2 row-start-2 min-h-0 min-w-0 ">
        <LazyBoundary label="Đang nạp mô hình 3D…"><Outlet /></LazyBoundary>
        {/* Màn hình hẹp không đủ chỗ cho hai cột bên nên mở bằng nút nổi. */}
        <QuickPanels narrow={!maximized} dockBelow={!maximized && !short} />
        <DockPanel />
        <Toast />
      </main>
      {!maximized && <Readings className="hidden lg:flex border-l border-slate-200 dark:border-white/10" />}
      <WindowLayer />
    </div>
  );
}
