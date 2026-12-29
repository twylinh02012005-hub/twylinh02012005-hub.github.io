import { lazy, memo, useRef, type ReactNode } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { DockTab } from '../../features/ui/uiSlice';
import { useDockResize } from '../../hooks/useDockResize';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useFollowSelection } from '../../hooks/useFollowSelection';
import { useUi } from '../../hooks/useUi';
import { BayPanel } from './bay/BayPanel';
import { LazyBoundary } from '../ui/LazyBoundary';

// Mỗi tab chỉ tải mã khi được mở.
const CalcStepsWindow = lazy(() => import('./settings/CalcStepsWindow').then((m) => ({ default: m.CalcStepsWindow })));
const LongitudinalStrengthWindow = lazy(() => import('./settings/LongitudinalStrengthWindow').then((m) => ({ default: m.LongitudinalStrengthWindow })));
const OperationLogWindow = lazy(() => import('./settings/OperationLogWindow').then((m) => ({ default: m.OperationLogWindow })));
const StabilityCalcWindow = lazy(() => import('./settings/StabilityCalcWindow').then((m) => ({ default: m.StabilityCalcWindow })));
const TankTableWindow = lazy(() => import('./settings/TankTableWindow').then((m) => ({ default: m.TankTableWindow })));

const TABS: readonly { id: DockTab; label: string }[] = [
  { id: 'bay', label: 'Sơ đồ bay' },
  { id: 'gz', label: 'Đường cong GZ' },
  { id: 'weather', label: 'Tiêu chuẩn thời tiết' },
  { id: 'strength', label: 'Sức bền dọc' },
  { id: 'tank', label: 'Két và nước dằn' },
  { id: 'calc', label: 'Cách tính' },
  { id: 'log', label: 'Nhật ký' },
  { id: 'lesson', label: 'Dữ liệu' },
];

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

  return (
    <section ref={sectionRef} aria-label="Sơ đồ bay và tính toán" style={floating || full ? undefined : {height: height ?? defaultHeight(tab, expanded)}} className={floating ? 'flex min-h-0 flex-row [--dock-pad:24px]' : full ? 'fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950' : 'relative flex shrink-0 flex-col border-t border-slate-200 bg-white/95 dark:border-white/10 dark:bg-slate-950/95'}>
      {!floating && !full && (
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
      {floating ? (
        // Khung nổi: danh sách tab xếp dọc bên trái, nút đóng ở trên cùng.
        <nav aria-label="Bảng tính toán" className="flex w-44 shrink-0 flex-col overflow-y-auto border-r border-slate-200 dark:border-white/10">
          {leading && <div className="flex h-10 shrink-0 border-b border-slate-200 dark:border-white/10">{leading}</div>}
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => setTab(item.id)}
              className={`shrink-0 border-l-2 px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                tab === item.id
                  ? 'border-sky-500 bg-sky-500/10 text-slate-800 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:bg-slate-500/5 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      ) : (
      <div className="flex shrink-0 items-center border-b border-slate-200 px-3 dark:border-white/10">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:thin]">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`fx-tab shrink-0 px-3 py-2.5 text-[13px] font-medium transition-colors [--tab-line:var(--color-sky-500)] ${
              tab === item.id
                ? 'text-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
        </div>
        <button
          type="button"
          onClick={() => setFull(!full)}
          aria-label={full ? 'Thu nhỏ bảng' : 'Phóng to bảng toàn màn hình'}
          title={full ? 'Thu nhỏ bảng (Esc)' : 'Phóng to bảng toàn màn hình'}
          className="shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>
      )}
      <div key={tab} className="fx-fade-in min-h-0 flex-1 overflow-auto p-3" style={tab === 'bay' && !floating ? {containerType: 'size'} : undefined}>
        {/* Mỗi tab một vùng riêng: tab này lỗi thì các tab khác vẫn mở được. */}
        <LazyBoundary>
        {tab === 'bay' ? (
          <BayPanel large={full} expanded={expanded} onResize={full || floating ? undefined : () => { setExpanded(!expanded); reset(); }} />
        ) : tab === 'gz' ? (
          <StabilityCalcWindow key="gz-view" initialTab="gz" stacked={floating} />
        ) : tab === 'weather' ? (
          <StabilityCalcWindow key="weather-view" initialTab="weather" stacked={floating} />
        ) : tab === 'strength' ? (
          <LongitudinalStrengthWindow stacked={floating} />
        ) : tab === 'tank' ? (
          <TankTableWindow />
        ) : tab === 'calc' ? (
          <CalcStepsWindow />
        ) : tab === 'log' ? (
          <OperationLogWindow />
        ) : (
          <StabilityCalcWindow key="data-view" initialTab="weights" />
        )}
        </LazyBoundary>
      </div>
    </section>
  );
});
