import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Controls, Readings } from '../components/layout/Console';
import { QuickPanels } from '../components/layout/QuickControls';
import type { WorkspaceContext } from '../pages/WorkspacePage';
import { Toolbar } from '../components/layout/Toolbar';
import { Toast } from '../components/ui/Toast';
import { DockPanel } from '../components/windows/DockPanel';
import { WindowLayer } from '../components/windows/WindowLayer';

export function MainLayout() {
  const [hidden, hide] = useState(false);
  return (
    <div className={hidden ? "grid h-screen grid-rows-[auto_1fr] overflow-hidden bg-slate-100 dark:bg-slate-950 dark:text-white" : "grid h-screen grid-rows-[auto_1fr] grid-cols-1 overflow-hidden bg-slate-100 text-slate-900 lg:grid-cols-[258px_minmax(0,1fr)_288px] dark:bg-[#070d17] dark:text-slate-100"}>
      <Toolbar />
      <div hidden={hidden} className="hidden lg:block min-h-0 overflow-y-auto border-r border-slate-200 dark:border-white/10" style={hidden ? {display:"none"} : undefined}><Controls /></div>
      <main style={{gridColumn: hidden ? 1 : undefined}} className="relative col-start-1 lg:col-start-2 row-start-2 min-h-0 min-w-0 ">
        <Outlet context={{ hidden, toggleHidden: () => hide(!hidden) } satisfies WorkspaceContext} />
        {hidden && <QuickPanels />}
        {!hidden && <DockPanel />}
        <Toast />
      </main>
      {!hidden && <Readings className="hidden lg:flex border-l border-slate-200 dark:border-white/10" />}
      {!hidden && <WindowLayer />}
    </div>
  );
}
