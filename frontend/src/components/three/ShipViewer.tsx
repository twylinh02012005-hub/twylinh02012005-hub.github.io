import { Box, FileText, Loader2, Maximize2, Minimize2, Waves, TriangleAlert, Video, X } from 'lucide-react';
import { useRef } from 'react';
import type { Object3D } from 'three';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { completeCrane, pauseCrane } from '../../features/stowage/stowageSlice';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { useUi } from '../../features/ui/uiSlice';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { useShipViewer } from '../../hooks/useShipViewer';
import type { PointCloudData } from '../../types/ship';
const views = [
  ['perspective', 'Phối cảnh'], ['top', 'Trên'], ['left', 'Trái'], ['right', 'Phải'],
  ['bow', 'Mũi'], ['stern', 'Lái'], ['underwater', 'Dưới nước'],
] as const;

export interface ShipViewerProps {
  deckYAt: (z:number)=>number;
  setLifted: (ids: ReadonlySet<number>) => void;
  ship: Object3D | null;
  cloud: PointCloudData | null;
  loading: boolean;
  error: string | null;
}

/** Khi phóng to, các nút nổi nằm ở mép trái nên thanh tiến độ lùi vào trong. Tiến độ lượt cẩu, luôn thấy trên khung 3D để có thể kết thúc ngay. */
function LiftProgress({ maximized }: { maximized: boolean }) {
  const dispatch = useAppDispatch();
  const lift = useAppSelector((state) => state.stowage.lift);
  if (!lift || lift.total < 2) return null;
  const button = 'pointer-events-auto rounded-md px-2.5 py-1 font-semibold';
  return (
    <div role="status" className={(maximized ? 'left-16' : 'left-16 lg:left-3') + ' pointer-events-none absolute top-3 flex max-lg:right-16 max-lg:w-fit max-lg:flex-wrap items-center gap-2 rounded-xl border border-slate-300/60 bg-white/95 px-3 py-2 text-xs text-slate-700 shadow-sm dark:border-white/10 dark:bg-slate-900/95 dark:text-slate-200'}>
      <span className="tabular-nums">{lift.kind === 'discharge' ? 'Đang dỡ' : 'Đang xếp'} {lift.index}/{lift.total} container</span>
      <progress className="w-24" max={lift.total} value={lift.index} />
      <button type="button" className={button + ' bg-slate-500/15'} onClick={() => dispatch(pauseCrane())}>{lift.paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
      <button type="button" className={button + ' bg-cyan-700 text-white'} onClick={() => dispatch(completeCrane())}>{lift.kind === 'discharge' ? 'Dỡ xong ngay' : 'Xếp xong ngay'}</button>
    </div>
  );
}

export function ShipViewer({ deckYAt, setLifted, ship, cloud, loading, error }: ShipViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const settings = useAppSelector(selectSettings);
  // Chỉ theo dõi mớn khi đường nước đang bật; tư thế tàu do cảnh 3D tự đọc store.
  const waterlineDraft = useAppSelector((state) => (state.settings.showWaterline ? state.dossier.ops?.draftMid : undefined) ?? state.settings.draft);
  const [viewsOpen, setViewsOpen] = useUi('viewsOpen');
  const [maximized, setMaximized] = useUi('viewerMaximized');

  const dispatch = useAppDispatch();
  const { setView } = useShipViewer(containerRef, {
    deckYAt,
    setLifted,
    ship,
    cloud,
    pointSize: settings.pointSize,
    colorMode: settings.colorMode,
    showPoints: settings.showPoints,
    showPort: settings.showPort,
    portAnimation: settings.portAnimation,
    showWaterline: settings.showWaterline,
    draft: settings.draft,
    waterlineDraft,
    autoRotate: settings.autoRotate,
    theme: settings.theme,
  });

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden">
      <div ref={containerRef} className="absolute inset-0" />
      <LiftProgress maximized={maximized} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-end gap-2.5 p-3">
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
              title={id === 'perspective' ? 'Phối cảnh · Đặt lại góc nhìn' : label}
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
        <button
          type="button"
          onClick={() => dispatch(toggleWindow('report'))}
          aria-label="Xem và xuất báo cáo"
          title="Xem và xuất báo cáo"
          className="pointer-events-auto grid size-10 place-items-center rounded-xl border border-slate-300/60 bg-white/90 text-slate-700 shadow-sm backdrop-blur hover:bg-cyan-500/15 focus-visible:ring-2 focus-visible:ring-cyan-500 dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-200"
        >
          <FileText className="size-5" />
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 p-3 text-[11px] text-slate-400">
        <span className="rounded-md bg-white/70 px-2 py-1 text-slate-600 backdrop-blur dark:bg-slate-950/45 dark:text-slate-400">
          Rê chuột để xem ô · Bấm để xếp/dỡ · Kéo để xoay · Cuộn để zoom
        </span>
      </div>

      <button
        type="button"
        onClick={() => setMaximized(!maximized)}
        aria-pressed={maximized}
        aria-label={maximized ? 'Thu nhỏ khung 3D, hiện các bảng' : 'Phóng to khung 3D, ẩn các bảng'}
        title={maximized ? 'Thu nhỏ (hiện các bảng)' : 'Phóng to (ẩn các bảng)'}
        className="absolute bottom-2 right-2 z-20 grid size-7 place-items-center rounded-md text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] transition-colors hover:bg-black/20 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
      </button>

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
