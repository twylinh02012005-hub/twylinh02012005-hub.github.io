import { hullClearance } from '../services/clearance';
import { BERTH_BED_Y } from '../services/port';
import { useOutletContext } from 'react-router-dom';
import { useDeferredValue, useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ShipViewer } from '../components/three/ShipViewer';
import { BottomDock } from '../components/windows/BottomDock';
import { setHydroResult } from '../features/hydro/hydroSlice';
import { logImpact, resetDossier, setDossier } from '../features/dossier/dossierSlice';
import { selectStowage, setHatchOpen } from '../features/stowage/stowageSlice';
import { selectSettings } from '../features/settings/settingsSlice';
import {
  selectShip,
  setModelMeta,
  setModelStatus,
  setPointStats,
} from '../features/ship/shipSlice';
import { useHydrostatics } from '../hooks/useHydrostatics';
import { useShipDossier } from '../hooks/useShipDossier';
import { useShipPointCloud } from '../hooks/useShipPointCloud';

/** Ngữ cảnh do MainLayout truyền xuống: chế độ phóng to khung 3D (ẩn các bảng). */
export interface WorkspaceContext {
  hidden: boolean;
  toggleHidden: () => void;
}

export function WorkspacePage() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);
  const ship = useAppSelector(selectShip);
  const stowage = useAppSelector(selectStowage);

  // Giữ thanh trượt mượt: lấy mẫu lại trên giá trị đã defer.
  const pointCount = useDeferredValue(settings.pointCount);
  const seed = useDeferredValue(settings.samplingSeed);

  const { status, ship: shipObject, cloud, meta, error, sampleMs, deckYAt, hullGeometry } = useShipPointCloud({
    url: ship.modelUrl,
    pointCount,
    seed,
    containers: stowage.containers,
    hatchOpen: stowage.hatchOpen,
    colorBy: stowage.colorBy,
  });

  useEffect(() => {
    if (meta) dispatch(setModelMeta(meta));
  }, [meta, dispatch]);

  useEffect(() => {
    const mapped = status === 'ready' ? 'ready' : status === 'error' ? 'error' : 'loading';
    dispatch(setModelStatus({ status: mapped, error }));
  }, [status, error, dispatch]);

  useEffect(() => {
    if (cloud) dispatch(setPointStats({ count: cloud.count, sampleMs, bounds: cloud.bounds }));
  }, [cloud, sampleMs, dispatch]);

  const { result } = useHydrostatics(cloud, {
    slices: settings.slices,
    draft: settings.draft,
    kg: settings.kg,
  });

  useEffect(() => {
    dispatch(setHydroResult(result));
  }, [result, dispatch]);

  // Phím tắt H: đóng/mở nắp hầm hàng.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'h' && event.key !== 'H') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      dispatch(setHatchOpen(!stowage.hatchOpen));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, stowage.hatchOpen]);

  const dossier = useShipDossier(
    cloud,
    settings.slices,
    settings.draft,
    settings.kg,
    stowage.containers,
    stowage.tankFills ?? stowage.ballastFill,
    stowage.density,
    deckYAt,
    stowage.lastOp,
  );

  const ops = dossier.ops;
  const { hidden, toggleHidden } = useOutletContext<WorkspaceContext>();
  const sinkY = ops ? settings.draft - ops.draftMid : 0;
  const trimRad = ops ? Math.atan(ops.tanTrim) : 0;
  const heelRad = ops ? -Math.atan(ops.tanHeel) : 0;

  const clearance = useMemo(
    () => ops ? hullClearance(hullGeometry, sinkY, trimRad, heelRad, BERTH_BED_Y) : null,
    [ops, hullGeometry, sinkY, trimRad, heelRad],
  );

  useEffect(() => {
    if (cloud) {
      dispatch(setDossier({ ...dossier, clearance }));
    } else {
      dispatch(resetDossier());
    }
  }, [cloud, dossier, clearance, dispatch]);

  // Ghi nhật ký "trước → sau" khi thao tác mới nhất đã tính xong (đúng với danh sách hiện tại).
  const impact = dossier.impact;
  useEffect(() => {
    if (impact && impact.after.cargoTeu === stowage.containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0)) {
      dispatch(logImpact(impact));
    }
  }, [impact, stowage.containers.length, dispatch]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <ShipViewer
          deckYAt={deckYAt}
          ship={shipObject}
          cloud={cloud}
          loading={status === 'loading'}
          error={error}
          sinkY={sinkY}
          trimRad={trimRad}
          heelRad={heelRad}
          waterlineDraft={ops ? ops.draftMid : settings.draft}
          maximized={hidden}
          onToggleMaximize={toggleHidden}
        />
      </div>
      <div hidden={hidden}><BottomDock /></div>
    </div>
  );
}
