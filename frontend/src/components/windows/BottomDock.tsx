import clsx from 'clsx';
import { memo, useRef, type ReactNode } from 'react';
import type { DockTab } from '../../features/ui/uiSlice';
import { useDockResize } from '../../hooks/useDockResize';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useFollowSelection } from '../../hooks/useFollowSelection';
import { useUi } from '../../hooks/useUi';
import { LazyBoundary } from '../ui/LazyBoundary';
import { DockContent } from './dock/DockContent';
import { SideTabs, TopTabs } from './dock/DockTabs';

/** Chiều cao bảng khi người dùng chưa kéo. */
function defaultHeight(tab: DockTab, expanded: boolean): string {
  switch (tab) {
    case 'tank': return 'min(62vh, 520px)';
    case 'bay': return expanded ? 'min(62vh, 455px)' : 'clamp(215px, 39vh, 425px)';
    case 'strength': return 'min(62vh, 465px)';
    case 'gz':
    case 'weather': return 'min(62vh, 420px)';
    default: return 'clamp(180px, 34vh, 380px)';
  }
}

/** `floating`: hiển thị trong khung nổi (cao theo nội dung, không vượt khung chứa). `leading`: phần tử đặt đầu thanh tab, vd. nút đóng. */
export const BottomDock = memo(function BottomDock({ floating = false, leading }: { floating?: boolean; leading?: ReactNode } = {}) {
  const [tab, setTab] = useUi('dockTab');
  const [expanded, setExpanded] = useUi('dockExpanded');
  useFollowSelection();

  // Phóng to phủ cả cửa sổ; Esc để trở lại.
  const [full, setFull] = useUi('dockFull');
  useEscapeKey(full, () => setFull(false));

  const sectionRef = useRef<HTMLElement>(null);
  const { height, reset, handlers } = useDockResize(sectionRef);
  const docked = !floating && !full;

  return (
    <section ref={sectionRef} aria-label="Sơ đồ bay và tính toán" style={docked ? { height: height ?? defaultHeight(tab, expanded) } : undefined}
      className={clsx(floating && 'flex min-h-0 flex-row [--dock-pad:24px]', !floating && full && 'fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950',
        docked && 'relative flex min-h-11 flex-col border-t border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950')}>
      {docked && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Kéo để đổi chiều cao bảng"
          title="Kéo lên/xuống để đổi chiều cao · Bấm đúp để trả về mặc định"
          {...handlers}
          onDoubleClick={reset}
          className="group absolute inset-x-0 -top-2.5 z-10 flex h-5 cursor-row-resize touch-none items-center justify-center hover:bg-cyan-500/10 active:bg-cyan-500/15"
        >
          <span className="h-1.5 w-20 rounded-full bg-slate-400/70 shadow-sm transition-colors group-hover:bg-cyan-500 group-active:bg-cyan-500" />
        </div>
      )}
      {floating ? <SideTabs tab={tab} onChange={setTab} leading={leading} /> : <TopTabs tab={tab} onChange={setTab} full={full} onFull={setFull} />}
      <div key={tab} className="fx-fade-in min-h-0 min-w-0 flex-1 overflow-auto p-3" style={tab === 'bay' && !floating ? { containerType: 'size' } : undefined}>
        {/* Mỗi tab một vùng riêng: tab này lỗi thì các tab khác vẫn mở được. */}
        <LazyBoundary>
          <DockContent tab={tab} large={full} floating={floating} expanded={expanded} onResize={docked ? () => { setExpanded(!expanded); reset(); } : undefined} />
        </LazyBoundary>
      </div>
    </section>
  );
});
