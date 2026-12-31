import { FileText, Maximize2, Minimize2 } from 'lucide-react';
import { useRef } from 'react';
import type { Object3D } from 'three';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { useUi } from '../../hooks/useUi';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { usePlayerShown } from '../../hooks/useLiftPlayer';
import { useShipViewer } from '../../hooks/useShipViewer';
import type { PointCloudData } from '../../types/ship';
import { floatButton } from '../ui/floatStyles';
import { LiftPlayer } from './LiftPlayer';
import { LoadOverlay } from './LoadOverlay';
import { ViewBar } from './ViewBar';

export interface ShipViewerProps {
  deckYAt: (z:number)=>number;
  setLifted: (ids: ReadonlySet<number>) => void;
  ship: Object3D | null;
  cloud: PointCloudData | null;
  loading: boolean;
  error: string | null;
}

export function ShipViewer({ deckYAt, setLifted, ship, cloud, loading, error }: ShipViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const settings = useAppSelector(selectSettings);
  // Chỉ theo dõi mớn khi đường nước đang bật; tư thế tàu do cảnh 3D tự đọc store.
  const waterlineDraft = useAppSelector((state) => (state.settings.showWaterline ? state.dossier.ops?.draftMid : undefined) ?? state.settings.draft);
  const [maximized, setMaximized] = useUi('viewerMaximized');
  const playerShown = usePlayerShown();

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

      {/* Xếp ngang: khung 3D thấp thì nút báo cáo không rơi xuống dưới nút phóng to ở góc dưới. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-end gap-2.5 p-3">
        <ViewBar onView={(view) => {
          if (settings.autoRotate) dispatch(updateSettings({ autoRotate: false }));
          setView(view);
        }} />
        <button
          type="button"
          onClick={() => dispatch(toggleWindow('report'))}
          aria-label="Xem và xuất báo cáo"
          title="Xem và xuất báo cáo"
          className={floatButton}
        >
          <FileText className="size-5" />
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 p-3 text-[12px] text-slate-500 dark:text-slate-400">
        {playerShown ? <div className="min-w-0 flex-1 pr-7"><LiftPlayer /></div> : (
          <span className="rounded-md bg-white/90 px-2 py-1 text-slate-600 dark:bg-slate-900/90 dark:text-slate-300">
            Rê chuột để xem ô · Bấm để xếp/dỡ · Kéo để xoay · Cuộn để zoom
          </span>
        )}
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

      {(loading || error) && <LoadOverlay error={error} />}
    </div>
  );
}
