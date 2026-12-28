import { lazy, memo, useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useAppDispatch } from '../../app/hooks';
import { useCalmStowage } from '../../hooks/useCalmStowage';
import { setCargoOptions, setFocusedBay, setPlanMode } from '../../features/stowage/stowageSlice';
import { followSelection, useUi, type DockTab } from '../../features/ui/uiSlice';
import { BAY_CENTERS } from '../../services/stowage';
import { bayCode } from '../../services/autoStow';
import { BayDiagram } from './BayDiagram';
import { WorkPlanTable } from './WorkPlanTable';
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

/** `floating`: hiển thị trong khung nổi (cao theo nội dung, không vượt khung chứa). `leading`: phần tử đặt đầu thanh tab, vd. nút đóng. */
export const BottomDock = memo(function BottomDock({ floating = false, leading }: { floating?: boolean; leading?: ReactNode } = {}) {
  const dispatch = useAppDispatch();
  const [tab, setTab] = useUi('dockTab');
  const [selectedBay, setSelectedBay] = useUi('dockBay');
  const [bayView, setBayView] = useUi('bayView');
  const showBay = (bay: number) => { setSelectedBay(bay); setBayView('diagram'); dispatch(setFocusedBay(bay)); };
  const stowage = useCalmStowage();
  const bowToStern = BAY_CENTERS.map((_, bay) => bay).reverse();
  const [expanded, setExpanded] = useUi('dockExpanded');
  const focused = stowage.containers.find(c => c.id === stowage.selectedId)
    ?? stowage.lift?.queue.find(c => c.id === stowage.selectedId);
  const focusId = focused?.id;
  const focusBay = focused?.bay;
  // Chạy cả khi bảng vừa hiện lại; reducer bỏ qua nếu vẫn là container cũ.
  useEffect(() => {
    dispatch(followSelection(focusId === undefined || focusBay === undefined ? null : { id: focusId, bay: focusBay }));
  }, [focusId, focusBay, dispatch]);

  // Phóng to phủ cả cửa sổ; Esc để trở lại.
  const [full, setFull] = useUi('dockFull');
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, setFull]);

  // Kéo mép trên để đổi chiều cao khung (null = chiều cao mặc định theo tab).
  const sectionRef = useRef<HTMLElement>(null);
  const [customHeight, setCustomHeight] = useUi('dockHeight');
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);
  const onResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!sectionRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startY: event.clientY, startHeight: sectionRef.current.getBoundingClientRect().height };
  };
  const onResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const max = Math.max(160, window.innerHeight - 160);
    const next = drag.current.startHeight - (event.clientY - drag.current.startY);
    setCustomHeight(Math.round(Math.min(max, Math.max(44, next))));
  };
  const onResizeEnd = () => { drag.current = null; };

  const defaultHeight = tab === "tank" ? "min(62vh, 520px)" : tab === "bay" ? (expanded ? "min(62vh, 455px)" : "clamp(215px, 39vh, 425px)") : (tab === 'strength' ? "min(62vh, 465px)" : tab === 'gz' || tab === 'weather' ? "min(62vh, 420px)" : "clamp(180px,34vh,380px)");

  return (
    <section ref={sectionRef} aria-label="Sơ đồ bay và tính toán" style={floating || full ? undefined : {height: customHeight ?? defaultHeight}} className={floating ? 'flex min-h-0 flex-row [--dock-pad:24px]' : full ? 'fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950' : 'relative flex shrink-0 flex-col border-t border-slate-200 bg-white/95 dark:border-white/10 dark:bg-slate-950/95'}>
      {!floating && !full && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Kéo để đổi chiều cao bảng"
          title="Kéo lên/xuống để đổi chiều cao · Bấm đúp để trả về mặc định"
          onPointerDown={onResizeStart}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeEnd}
          onPointerCancel={onResizeEnd}
          onDoubleClick={() => setCustomHeight(null)}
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
            className={`shrink-0 px-3 py-2.5 text-[13px] font-medium transition-colors ${
              tab === item.id
                ? 'border-b-2 border-sky-500 text-slate-800 dark:text-slate-100'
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
      <div className="min-h-0 flex-1 overflow-auto p-3" style={tab === 'bay' && !floating ? {containerType: 'size'} : undefined}>
        {/* Mỗi tab một vùng riêng: tab này lỗi thì các tab khác vẫn mở được. */}
        <LazyBoundary key={tab}>
        {tab === 'bay' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([['add', 'Xếp'], ['remove', 'Dỡ'], ['move', 'Di chuyển']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => dispatch(setPlanMode(value))}
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    stowage.mode === value
                      ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-300 text-slate-600 dark:border-white/10 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
              {([20,40] as const).map(feet=><button key={feet} type="button" aria-pressed={stowage.feet===feet}
                className="rounded border border-slate-500/30 px-2 py-1 text-xs aria-pressed:bg-cyan-600 aria-pressed:text-white"
                onClick={()=>dispatch(setCargoOptions({feet}))}>{feet} ft</button>)}
              <span className="ml-2 border-l border-slate-500/30 pl-3 text-xs text-slate-500 dark:text-slate-300">Bay (mũi → lái)</span>
              {bowToStern.map((bay) => (
                <button
                  key={bay}
                  type="button"
                  title={`Bay ${bayCode(bay)} (40 ft)`}
                  aria-pressed={bayView === 'diagram' && selectedBay === bay}
                  onClick={() => showBay(bay)}
                  className={`rounded-md border px-2.5 py-1 tabular-nums text-[11px] ${
                    bayView === 'diagram' && bay === selectedBay
                      ? 'border-amber-500 bg-amber-400 font-semibold text-slate-900'
                      : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {bayCode(bay)}
                </button>
              ))}
              <button type="button" aria-pressed={bayView === 'work'} onClick={() => setBayView(bayView === 'work' ? 'diagram' : 'work')}
                className="ml-2 rounded-md border border-slate-300 px-2.5 py-1 text-[11px] text-slate-600 aria-pressed:border-sky-500 aria-pressed:bg-sky-500/10 aria-pressed:text-sky-700 dark:border-white/10 dark:text-slate-300 dark:aria-pressed:text-sky-300" title="Trình tự xếp dỡ theo từng bay">Trình tự</button>
              {!full && !floating && <button className="ml-auto text-xs text-cyan-600 dark:text-cyan-300" onClick={()=>{ setExpanded(!expanded); setCustomHeight(null); }}>{expanded?'Thu gọn':'Mở rộng'}</button>}
            </div>
            {bayView === 'work' ? <WorkPlanTable onPickBay={showBay} /> : <BayDiagram bay={selectedBay} large={full} />}
          </div>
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
