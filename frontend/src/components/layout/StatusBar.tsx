import { useAppSelector } from '../../app/hooks';
import { selectHydro } from '../../features/hydro/hydroSlice';
import { selectSettings } from '../../features/settings/settingsSlice';
import { selectShip } from '../../features/ship/shipSlice';
import { formatCompact, formatNumber } from '../../utils/math';

const statusLabel = {
  idle: 'Chờ',
  loading: 'Đang nạp',
  ready: 'Sẵn sàng',
  error: 'Lỗi',
} as const;

export function StatusBar() {
  const ship = useAppSelector(selectShip);
  const settings = useAppSelector(selectSettings);
  const hydro = useAppSelector(selectHydro);

  return (
    <footer className="col-span-full flex h-7 items-center gap-3 overflow-hidden border-t border-slate-200 bg-white/80 px-3 text-[11px] text-slate-500 backdrop-blur dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-400">
      <span className="flex items-center gap-1.5">
        <span
          className={`size-1.5 rounded-full ${
            ship.status === 'ready'
              ? 'bg-emerald-500'
              : ship.status === 'error'
                ? 'bg-rose-500'
                : 'bg-amber-500'
          }`}
        />
        {statusLabel[ship.status]}
      </span>
      <span className="hidden sm:inline">{ship.meta?.name ?? 'Chưa có mô hình'}</span>
      <span className="font-mono">{formatCompact(ship.pointCount)} điểm</span>
      <span className="hidden font-mono sm:inline">
        lấy mẫu {formatNumber(ship.sampleMs, 0)} ms
      </span>
      <span className="hidden font-mono md:inline">T = {formatNumber(settings.draft, 1)} m</span>
      {hydro.result && (
        <span className="hidden font-mono md:inline">GM = {formatNumber(hydro.result.gm, 2)} m</span>
      )}
      <span className="ml-auto hidden font-mono lg:inline">React · Three.js · Redux · KaTeX</span>
    </footer>
  );
}
