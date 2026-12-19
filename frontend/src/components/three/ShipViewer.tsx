import { Loader2, RotateCcw, TriangleAlert } from 'lucide-react';
import { useRef } from 'react';
import type { Object3D } from 'three';
import { useAppSelector } from '../../app/hooks';
import { selectSettings } from '../../features/settings/settingsSlice';
import { useShipViewer } from '../../hooks/useShipViewer';
import type { PointCloudData } from '../../types/ship';
import { formatCompact } from '../../utils/math';
import { Button } from '../ui';

export interface ShipViewerProps {
  ship: Object3D | null;
  cloud: PointCloudData | null;
  loading: boolean;
  error: string | null;
  sinkY: number;
  trimRad: number;
  heelRad: number;
  waterlineDraft: number;
}

export function ShipViewer({ ship, cloud, loading, error, sinkY, trimRad, heelRad, waterlineDraft }: ShipViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const settings = useAppSelector(selectSettings);

  const { resetView } = useShipViewer(containerRef, {
    ship,
    cloud,
    pointSize: settings.pointSize,
    colorMode: settings.colorMode,
    showPoints: settings.showPoints,
    showPort: settings.showPort,
    portAnimation: settings.portAnimation,
    showWaterline: settings.showWaterline,
    draft: settings.draft,
    sinkY,
    trimRad,
    heelRad,
    waterlineDraft,
    autoRotate: settings.autoRotate,
    theme: settings.theme,
  });

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden">
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
        <div className="pointer-events-auto rounded-lg border border-slate-200 bg-white/75 px-3 py-1.5 text-[11px] font-medium text-slate-700 backdrop-blur dark:border-white/10 dark:bg-slate-950/55 dark:text-slate-200">
          {cloud
            ? `Vỏ trơn · ${formatCompact(cloud.count)} điểm phân tích`
            : 'Đang chờ mô hình…'}
        </div>
        <Button
          variant="subtle"
          size="sm"
          onClick={resetView}
          className="pointer-events-auto border border-slate-200 bg-white/75 text-slate-700 backdrop-blur hover:bg-white dark:border-white/10 dark:bg-slate-950/55 dark:text-slate-200 dark:hover:bg-slate-900/80"
          title="Đặt lại góc nhìn"
        >
          <RotateCcw className="size-3.5" />
          Góc nhìn
        </Button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 text-[11px] text-slate-400">
        <span className="rounded-md bg-white/70 px-2 py-1 text-slate-600 backdrop-blur dark:bg-slate-950/45 dark:text-slate-400">
          Kéo để xoay · Cuộn để zoom · Chuột phải để dịch
        </span>
        <span className="rounded-md bg-white/70 px-2 py-1 font-mono text-slate-600 backdrop-blur dark:bg-slate-950/45 dark:text-slate-400">
          {settings.showWaterline ? `WL ${settings.draft.toFixed(1)} m` : 'WL tắt'}
        </span>
      </div>

      {(loading || error) && (
        <div className="absolute inset-0 grid place-items-center bg-slate-950/35 backdrop-blur-[2px]">
          {error ? (
            <div className="max-w-sm rounded-xl border border-rose-500/30 bg-rose-950/70 p-4 text-center text-xs text-rose-100">
              <TriangleAlert className="mx-auto mb-2 size-5 text-rose-400" />
              <p className="font-semibold">Không nạp được mô hình</p>
              <p className="mt-1 break-words opacity-80">{error}</p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-full bg-slate-950/70 px-4 py-2 text-xs text-slate-200">
              <Loader2 className="size-4 animate-spin text-cyan-400" />
              Đang nạp mô hình và dựng vỏ tàu…
            </div>
          )}
        </div>
      )}
    </div>
  );
}
