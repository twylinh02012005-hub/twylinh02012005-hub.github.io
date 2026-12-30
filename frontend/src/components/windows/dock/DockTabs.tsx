import { Maximize2, Minimize2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DockTab } from '../../../features/ui/uiSlice';
import { useRevealActive } from '../../../hooks/useRevealActive';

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

interface TabsProps { tab: DockTab; onChange: (tab: DockTab) => void }

/** Khung nổi: danh sách tab xếp dọc bên trái, nút đóng (`leading`) ở trên cùng. */
export function SideTabs({ tab, onChange, leading }: TabsProps & { leading?: ReactNode }) {
  return (
    <nav aria-label="Bảng tính toán" className="flex w-44 shrink-0 flex-col overflow-y-auto border-r border-slate-200 dark:border-white/10">
      {leading && <div className="flex h-10 shrink-0 border-b border-slate-200 dark:border-white/10">{leading}</div>}
      {TABS.map((item) => (
        <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined} onClick={() => onChange(item.id)}
          className="shrink-0 border-l-2 border-transparent px-3 py-2.5 text-left text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-500/5 hover:text-slate-700 aria-[current=page]:border-sky-500 aria-[current=page]:bg-sky-500/10 aria-[current=page]:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 dark:aria-[current=page]:text-slate-100">
          {item.label}
        </button>
      ))}
    </nav>
  );
}

/** Thanh tab ngang và nút phóng to. Khung hẹp thì tab đang chọn tự cuộn vào tầm nhìn. */
export function TopTabs({ tab, onChange, full, onFull }: TabsProps & { full: boolean; onFull: (full: boolean) => void }) {
  const boxRef = useRevealActive<HTMLDivElement>(tab);
  const Icon = full ? Minimize2 : Maximize2;
  return (
    <div className="flex shrink-0 items-center border-b border-slate-200 px-3 dark:border-white/10">
      <div ref={boxRef} className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:thin]">
        {TABS.map((item) => (
          <button key={item.id} type="button" aria-pressed={tab === item.id} data-active={tab === item.id || undefined} onClick={() => onChange(item.id)}
            className="fx-tab shrink-0 px-3 py-2.5 text-[13px] font-medium text-slate-600 transition-colors [--tab-line:var(--color-sky-500)] hover:text-slate-700 aria-pressed:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 dark:aria-pressed:text-slate-100">
            {item.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onFull(!full)} aria-label={full ? 'Thu nhỏ bảng' : 'Phóng to bảng toàn màn hình'} title={full ? 'Thu nhỏ bảng (Esc)' : 'Phóng to bảng toàn màn hình'}
        className="shrink-0 rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100">
        <Icon className="size-4" />
      </button>
    </div>
  );
}
