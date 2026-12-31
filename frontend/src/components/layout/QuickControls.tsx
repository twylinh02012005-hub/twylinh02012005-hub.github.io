import { lazy, type ReactNode } from 'react';
import { Eye, PictureInPicture2, Search, type LucideIcon } from 'lucide-react';
import { usePlayerShown } from '../../hooks/useLiftPlayer';
import { useUi } from '../../hooks/useUi';
import type { ControlsTab, DockTab, QuickPanelId, ReadingsTab } from '../../features/ui/uiSlice';
import { floatButton } from '../ui/floatStyles';
import { LazyBoundary } from '../ui/LazyBoundary';
import { TabBar } from '../ui/TabBar';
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

const PANEL =
  'fx-window-in pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-300/60 bg-white shadow-lg dark:border-white/10 dark:bg-slate-900';

/** Bề rộng khung nổi vừa với nội dung từng thẻ; thẻ không ghi ở đây rộng 1000px. */
const DOCK_WIDTH: Partial<Record<DockTab, string>> = {
  bay: 'w-[min(960px,100%)]',
  gz: 'w-[min(820px,100%)]',
  weather: 'w-[min(820px,100%)]',
  strength: 'w-[min(820px,100%)]',
};

const ITEMS: { id: QuickPanelId; label: string; icon: LucideIcon }[] = [
  { id: 'controls', label: 'bảng điều khiển', icon: Eye },
  { id: 'readings', label: 'bảng trạng thái tải', icon: Search },
  { id: 'dock', label: 'sơ đồ bay và tính toán', icon: PictureInPicture2 },
];

/** Khung của bảng Điều khiển hoặc Trạng thái tải: hàng tab và nội dung cuộn dọc. */
function SidePanel({ width, tabs, children }: { width: string; tabs: ReactNode; children: ReactNode }) {
  return (
    <div className={`${PANEL} max-h-full ${width}`}>
      {tabs}
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

/**
 * Cột nút nổi cố định ở góc trên-trái khung 3D (chế độ ẩn bảng):
 * con mắt → bảng điều khiển, kính lúp → trạng thái tải, cửa sổ → sơ đồ bay & tính toán.
 * `narrow`: khung 3D chưa phóng to, chỉ hiện trên màn hình hẹp. `dockBelow`: sơ đồ bay đã có sẵn bên dưới nên không cần nút.
 * Bảng đang mở hiện bên phải cột nút, cao từ trên xuống; mỗi lúc chỉ mở một bảng.
 */
export function QuickPanels({ narrow = false, dockBelow = false }: { narrow?: boolean; dockBelow?: boolean }) {
  const [chosen, setOpen] = useUi('quickPanel');
  const open = dockBelow && chosen === 'dock' ? null : chosen;
  const [controlsTab, setControlsTab] = useUi('controlsTab');
  const [readingsTab, setReadingsTab] = useUi('readingsTab');
  const [dockTab] = useUi('dockTab');
  const playerShown = usePlayerShown();

  return (
    <div className={`${narrow ? 'lg:hidden ' : ''}pointer-events-none absolute ${playerShown ? 'bottom-28' : 'bottom-14'} left-3 right-3 top-3 z-20 flex items-start gap-2`}>
      <div className="flex shrink-0 flex-col gap-2">
        {ITEMS.filter(({ id }) => !dockBelow || id !== 'dock').map(({ id, label, icon: Icon }) => {
          const text = `${open === id ? 'Ẩn' : 'Hiện'} ${label}`;
          return (
            <button key={id} type="button" aria-pressed={open === id} onClick={() => setOpen(open === id ? null : id)}
              aria-label={text} title={text} className={floatButton}>
              <Icon className="size-5" />
            </button>
          );
        })}
      </div>

      {open === 'controls' && (
        <SidePanel width="w-[min(350px,100%)]" tabs={<TabBar label="Bảng điều khiển" tabs={CONTROL_TABS} value={controlsTab} onChange={setControlsTab} />}>
          <Controls tab={controlsTab} className="!h-auto !bg-transparent" />
        </SidePanel>
      )}
      {open === 'readings' && (
        <SidePanel width="w-[min(380px,100%)]" tabs={<TabBar label="Trạng thái tải" tabs={READING_TABS} value={readingsTab} onChange={setReadingsTab} />}>
          <Readings tab={readingsTab} className="!h-auto !bg-transparent" />
        </SidePanel>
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
