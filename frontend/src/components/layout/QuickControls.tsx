import { lazy, type ReactNode } from 'react';
import { Eye, PictureInPicture2, Search } from 'lucide-react';
import { usePlayerShown } from '../../hooks/useLiftPlayer';
import { useUi } from '../../hooks/useUi';
import type { ControlsTab, DockTab, QuickPanelId, ReadingsTab } from '../../features/ui/uiSlice';
import { LazyBoundary } from '../ui/LazyBoundary';
import { Controls } from './console/Controls';
import { Readings } from './console/Readings';

const BottomDock = lazy(() => import('../windows/BottomDock').then((m) => ({ default: m.BottomDock })));

const CONTROL_TABS: [ControlsTab, string][] = [
  ['ops', 'Thao tác'],
  ['scenario', 'Kịch bản'],
  ['crane', 'Tốc độ cẩu'],
  ['water', 'Vùng nước cảng'],
];

const READING_TABS: [ReadingsTab, string][] = [
  ['draft', 'Mớn nước'],
  ['stability', 'Ổn định'],
  ['weight', 'Trọng lượng'],
  ['safety', 'Kiểm tra an toàn'],
];

const ICON_BUTTON =
  'pointer-events-auto grid size-10 shrink-0 place-items-center rounded-xl border border-slate-300/60 bg-white/90 text-slate-700 shadow-sm backdrop-blur hover:bg-cyan-500/15 focus-visible:ring-2 focus-visible:ring-cyan-500 aria-pressed:border-cyan-600 aria-pressed:bg-cyan-50 aria-pressed:text-cyan-700 dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-200 dark:aria-pressed:border-cyan-400 dark:aria-pressed:bg-cyan-950/80 dark:aria-pressed:text-cyan-300';
const PANEL =
  'fx-window-in pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-300/60 bg-white/95 shadow-lg backdrop-blur dark:border-white/10 dark:bg-slate-950/90';
const TAB =
  'fx-tab flex-auto whitespace-nowrap px-1.5 pb-3 pt-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-cyan-500/10 aria-selected:text-cyan-700 dark:text-slate-300 dark:aria-selected:text-cyan-300';

/** Bề rộng khung nổi vừa với nội dung từng thẻ; thẻ không ghi ở đây rộng 1000px. */
const DOCK_WIDTH: Partial<Record<DockTab, string>> = {
  bay: 'w-[min(960px,100%)]',
  gz: 'w-[min(820px,100%)]',
  weather: 'w-[min(820px,100%)]',
  strength: 'w-[min(820px,100%)]',
};

function TabBar<T extends string>({ label, tabs, value, onChange }: {
  label: string; tabs: [T, string][]; value: T; onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 border-b border-slate-200 dark:border-white/10">
      {tabs.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)} className={TAB}>
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * Cột nút nổi cố định ở góc trên-trái khung 3D (chế độ ẩn bảng):
 * con mắt → bảng điều khiển, kính lúp → trạng thái tải, cửa sổ → sơ đồ bay & tính toán.
 * `narrow`: khung 3D chưa phóng to, chỉ hiện trên màn hình hẹp; sơ đồ bay đã có sẵn bên dưới nên không cần nút.
 * Bảng đang mở hiện bên phải cột nút, cao từ trên xuống; mỗi lúc chỉ mở một bảng.
 */
export function QuickPanels({ narrow = false }: { narrow?: boolean }) {
  const [chosen, setOpen] = useUi('quickPanel');
  const open = narrow && chosen === 'dock' ? null : chosen;
  const [controlsTab, setControlsTab] = useUi('controlsTab');
  const [readingsTab, setReadingsTab] = useUi('readingsTab');
  const [dockTab] = useUi('dockTab');
  const playerShown = usePlayerShown();

  const items: { id: QuickPanelId; label: string; icon: ReactNode }[] = [
    { id: 'controls', label: 'bảng điều khiển', icon: <Eye className="size-5" /> },
    { id: 'readings', label: 'bảng trạng thái tải', icon: <Search className="size-5" /> },
    { id: 'dock', label: 'sơ đồ bay và tính toán', icon: <PictureInPicture2 className="size-5" /> },
  ];

  return (
    <div className={`${narrow ? 'lg:hidden ' : ''}pointer-events-none absolute ${playerShown ? 'bottom-28' : 'bottom-14'} left-3 right-3 top-3 z-20 flex items-start gap-2`}>
      <div className="flex shrink-0 flex-col gap-2">
        {items.filter(({ id }) => !narrow || id !== 'dock').map(({ id, label, icon }) => {
          const text = `${open === id ? 'Ẩn' : 'Hiện'} ${label}`;
          return (
            <button key={id} type="button" aria-pressed={open === id} onClick={() => setOpen(open === id ? null : id)}
              aria-label={text} title={text} className={ICON_BUTTON}>
              {icon}
            </button>
          );
        })}
      </div>

      {open === 'controls' && (
        <div className={`${PANEL} max-h-full w-[min(350px,100%)]`}>
          <TabBar label="Bảng điều khiển" tabs={CONTROL_TABS} value={controlsTab} onChange={setControlsTab} />
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
            <Controls tab={controlsTab} className="!h-auto !bg-transparent" />
          </div>
        </div>
      )}
      {open === 'readings' && (
        <div className={`${PANEL} max-h-full w-[min(380px,100%)]`}>
          <TabBar label="Trạng thái tải" tabs={READING_TABS} value={readingsTab} onChange={setReadingsTab} />
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
            <Readings tab={readingsTab} className="!h-auto !bg-transparent" />
          </div>
        </div>
      )}
      {open === 'dock' && (
        // Khung cao theo nội dung, tối đa bằng vùng trống; vùng này cũng là mốc cqh để sơ đồ bay tự thu nhỏ.
        <div className="h-full min-w-0 flex-1" style={{containerType: 'size'}}>
        <div className={`${PANEL} max-h-full ${DOCK_WIDTH[dockTab] ?? 'w-[min(1000px,100%)]'}`}>
          <LazyBoundary><BottomDock floating /></LazyBoundary>
        </div>
        </div>
      )}
    </div>
  );
}
