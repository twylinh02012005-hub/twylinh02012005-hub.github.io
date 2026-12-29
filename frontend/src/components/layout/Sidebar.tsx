import { PictureInPicture2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectShip } from '../../features/ship/shipSlice';
import type { WindowId } from '../../features/windows/windowCatalog';
import { openWindow } from '../../features/windows/windowsSlice';
import { formatCompact, formatNumber } from '../../utils/math';
import { MathText } from '../math/MathText';
import { Card } from '../ui';
import { ParametersPanel } from './ParametersPanel';
import { DossierLinks, SettingsLinks } from './SidebarLinks';

function PopupWindowButton({ label, windowId }: { label: string; windowId: WindowId }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      onClick={() => dispatch(openWindow(windowId))}
      aria-label={label}
      title={label}
      className="rounded-md p-1 text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
    >
      <PictureInPicture2 className="size-4" />
    </button>
  );
}

export function Sidebar() {
  const ship = useAppSelector(selectShip);
  const bounds = ship.cloudBounds ?? ship.meta?.bounds ?? null;
  const height = bounds ? bounds.max.y - bounds.min.y : 20;

  const modelStats: [string, string][] = [
    ['Đa giác', ship.meta ? formatCompact(ship.meta.triangles) : '—'],
    ['Điểm', formatCompact(ship.pointCount)],
    ['Cao', ship.meta ? `${formatNumber(height, 1)} m` : '—'],
    ['Mẫu', ship.sampleMs ? `${formatNumber(ship.sampleMs, 0)} ms` : '—'],
  ];

  return (
    <aside className="col-start-1 row-start-2 hidden min-h-0 flex-col gap-3 overflow-y-auto border-r border-slate-200 bg-slate-50/70 p-3 lg:flex dark:border-white/10 dark:bg-slate-950/40 [&>section]:shrink-0">
      <Card
        compact
        collapsible
        title="Mô hình"
        subtitle={ship.meta?.name ?? 'Đang nạp…'}
        actions={<PopupWindowButton label="Mở Mô hình thành cửa sổ nổi" windowId="model" />}
      >
        <dl className="grid grid-cols-4 gap-1.5 text-[11.5px] leading-tight">
          {modelStats.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="truncate text-slate-600 dark:text-slate-300">{label}</dt>
              <dd className="truncate tabular-nums text-slate-800 dark:text-slate-100"><MathText>{value}</MathText></dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card
        collapsible
        title="Tham số"
        subtitle="Thuỷ tĩnh & đám mây điểm"
        actions={<PopupWindowButton label="Mở Tham số thành cửa sổ nổi" windowId="parameters" />}
      >
        <ParametersPanel />
      </Card>

      <Card
        collapsible
        title="Cài đặt"
        subtitle="Mở thành cửa sổ riêng"
        actions={<PopupWindowButton label="Mở Cài đặt thành cửa sổ nổi" windowId="settingsHub" />}
      >
        <SettingsLinks />
      </Card>

      <Card
        collapsible
        title="Hồ sơ tàu"
        subtitle="Thủy tĩnh, KN, bố trí chung, két"
        actions={<PopupWindowButton label="Mở Hồ sơ tàu thành cửa sổ nổi" windowId="dossierHub" />}
      >
        <DossierLinks />
      </Card>
    </aside>
  );
}
