import { Box, Loader2, Maximize2, Minimize2, Waves, TriangleAlert, Video, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Object3D } from 'three';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { useShipViewer } from '../../hooks/useShipViewer';
import type { PointCloudData } from '../../types/ship';
const views = [
  ['perspective', 'Phối cảnh'], ['top', 'Trên'], ['left', 'Trái'], ['right', 'Phải'],
  ['bow', 'Mũi'], ['stern', 'Lái'], ['underwater', 'Dưới nước'],
] as const;

export interface ShipViewerProps {
  deckYAt: (z:number)=>number;
  ship: Object3D | null;
  cloud: PointCloudData | null;
  loading: boolean;
  error: string | null;
  sinkY: number;
  trimRad: number;
  heelRad: number;
  waterlineDraft: number;
  /** Khung 3D đang phóng to (các bảng bên bị ẩn). */
  maximized?: boolean;
  onToggleMaximize?: () => void;
}

export function ShipViewer({ deckYAt, ship, cloud, loading, error, sinkY, trimRad, heelRad, waterlineDraft, maximized = false, onToggleMaximize }: ShipViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const settings = useAppSelector(selectSettings);
  const [viewsOpen, setViewsOpen] = useState(false);

  const dispatch = useAppDispatch();
  const { setView } = useShipViewer(containerRef, {
    deckYAt,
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

      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-end p-3">
        {!viewsOpen ? (
          <button
            type="button"
            onClick={() => setViewsOpen(true)}
            aria-label="Hiện thanh góc nhìn"
            title="Góc nhìn"
            className="pointer-events-auto grid size-10 place-items-center rounded-xl border border-slate-300/60 bg-white/90 text-slate-700 shadow-sm backdrop-blur hover:bg-cyan-500/15 focus-visible:ring-2 focus-visible:ring-cyan-500 dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-200"
          >
            <Video className="size-5" />
          </button>
        ) : (
        <div role="group" aria-label="Góc nhìn tàu" className="pointer-events-auto flex flex-wrap rounded-xl border border-slate-300/60 bg-white/90 p-1 text-slate-700 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-200">
          {views.map(([id, label]) => (
            <button
              key={id}
              type="button"
              title={id === 'perspective' ? 'Phối cảnh (Perspective) · Đặt lại góc nhìn' : label}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-cyan-500/15 focus-visible:ring-2 focus-visible:ring-cyan-500 active:bg-cyan-500/25"
              onClick={() => {
                if (settings.autoRotate) dispatch(updateSettings({ autoRotate: false }));
                setView(id);
              }}
            >
              {id === 'perspective' && <Box className="size-4" />}
              {id === 'underwater' && <Waves className="size-4 text-cyan-500" />}
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setViewsOpen(false)}
            aria-label="Ẩn thanh góc nhìn"
            title="Ẩn thanh góc nhìn"
            className="ml-1 grid place-items-center rounded-lg border-l border-slate-300/60 px-2 py-2 text-slate-500 hover:bg-cyan-500/15 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-500 dark:border-white/10 dark:hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 p-3 text-[11px] text-slate-400">
        <span className="rounded-md bg-white/70 px-2 py-1 text-slate-600 backdrop-blur dark:bg-slate-950/45 dark:text-slate-400">
          Rê chuột để xem ô · Bấm để xếp/dỡ · Kéo để xoay · Cuộn để zoom
        </span>
      </div>

      {onToggleMaximize && (
        <button
          type="button"
          onClick={onToggleMaximize}
          aria-pressed={maximized}
          aria-label={maximized ? 'Thu nhỏ khung 3D, hiện các bảng' : 'Phóng to khung 3D, ẩn các bảng'}
          title={maximized ? 'Thu nhỏ (hiện các bảng)' : 'Phóng to (ẩn các bảng)'}
          className="absolute bottom-2 right-2 z-20 grid size-7 place-items-center rounded-md text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] transition-colors hover:bg-black/20 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      )}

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
