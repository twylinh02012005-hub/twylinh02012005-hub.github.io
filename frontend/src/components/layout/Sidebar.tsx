import { Activity, Cloud, Cylinder, DraftingCompass, Info, Layers, LayoutGrid, Scale, Settings2, Sigma, Waves } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { selectShip } from '../../features/ship/shipSlice';
import { HULL_DRAFT_MAX, HULL_KG_MAX } from '../../services/hull';
import { openWindow } from '../../features/windows/windowsSlice';
import { formatCompact, formatNumber } from '../../utils/math';
import { Button, Card, Slider } from '../ui';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);
  const ship = useAppSelector(selectShip);
  const bounds = ship.cloudBounds ?? ship.meta?.bounds ?? null;
  const height = bounds ? bounds.max.y - bounds.min.y : 20;

  return (
    <aside className="col-start-1 row-start-2 hidden min-h-0 flex-col gap-3 overflow-y-auto border-r border-slate-200 bg-slate-50/70 p-3 lg:flex dark:border-white/10 dark:bg-slate-950/40">
      <Card title="Mô hình" subtitle={ship.meta?.name ?? 'Đang nạp…'}>
        <dl className="grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Đa giác</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-100">
              {ship.meta ? formatCompact(ship.meta.triangles) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Điểm hiện tại</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-100">
              {formatCompact(ship.pointCount)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Chiều cao</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-100">
              {ship.meta ? `${formatNumber(height, 1)} m` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Lấy mẫu</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-100">
              {ship.sampleMs ? `${formatNumber(ship.sampleMs, 0)} ms` : '—'}
            </dd>
          </div>
        </dl>
      </Card>

      <Card title="Tham số" subtitle="Thuỷ tĩnh & đám mây điểm">
        <div className="space-y-3.5">
          <Slider
            label="Mớn nước T"
            min={0}
            max={HULL_DRAFT_MAX}
            step={0.1}
            value={Math.min(settings.draft, HULL_DRAFT_MAX)}
            onChange={(draft) => dispatch(updateSettings({ draft }))}
            format={(value) => `${value.toFixed(1)} m`}
          />
          <Slider
            label="KG · trọng tâm"
            min={0}
            max={HULL_KG_MAX}
            step={0.1}
            value={Math.min(settings.kg, HULL_KG_MAX)}
            onChange={(kg) => dispatch(updateSettings({ kg }))}
            format={(value) => `${value.toFixed(1)} m`}
          />
          <Slider
            label="Số lát cắt"
            min={16}
            max={160}
            step={8}
            value={settings.slices}
            onChange={(slices) => dispatch(updateSettings({ slices }))}
          />
          <Slider
            label="Số điểm mục tiêu"
            min={20_000}
            max={300_000}
            step={10_000}
            value={settings.pointCount}
            onChange={(pointCount) => dispatch(updateSettings({ pointCount }))}
            format={formatCompact}
          />
        </div>
      </Card>

      <Card title="Cài đặt" subtitle="Mở thành cửa sổ riêng" bodyClassName="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('appearance'))}>
          <Settings2 className="size-3.5" />
          Giao diện
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('pointCloud'))}>
          <Cloud className="size-3.5" />
          Đám mây
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('algorithm'))}>
          <Sigma className="size-3.5" />
          Thuật toán
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('model'))}>
          <Layers className="size-3.5" />
          Mô hình
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="col-span-2"
          onClick={() => dispatch(openWindow('about'))}
        >
          <Info className="size-3.5" />
          Giới thiệu & công thức
        </Button>
      </Card>

      <Card title="Hồ sơ tàu" subtitle="Thủy tĩnh, KN, bố trí chung, két" bodyClassName="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('hydroTable'))}>
          <Waves className="size-3.5" />
          Thủy tĩnh
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('knCurve'))}>
          <Activity className="size-3.5" />
          KN & GZ
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('generalArrangement'))}>
          <DraftingCompass className="size-3.5" />
          Bố trí chung
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('tankTable'))}>
          <Cylinder className="size-3.5" />
          Dung két
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('stowagePlan'))}>
          <LayoutGrid className="size-3.5" />
          Kế hoạch xếp dỡ
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('loadingStability'))}>
          <Scale className="size-3.5" />
          Ổn định xếp dỡ
        </Button>
      </Card>
    </aside>
  );
}
