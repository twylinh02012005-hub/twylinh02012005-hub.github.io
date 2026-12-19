import { useDeferredValue, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ShipViewer } from '../components/three/ShipViewer';
import { setHydroResult } from '../features/hydro/hydroSlice';
import { resetDossier, setDossier } from '../features/dossier/dossierSlice';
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

export function WorkspacePage() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);
  const ship = useAppSelector(selectShip);
  const stowage = useAppSelector(selectStowage);

  // Giữ thanh trượt mượt: lấy mẫu lại trên giá trị đã defer.
  const pointCount = useDeferredValue(settings.pointCount);
  const seed = useDeferredValue(settings.samplingSeed);

  const { status, ship: shipObject, cloud, meta, error, sampleMs, deckYAt } = useShipPointCloud({
    url: ship.modelUrl,
    pointCount,
    seed,
    containers: stowage.containers,
    hatchOpen: stowage.hatchOpen,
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
    stowage.ballastFill,
    stowage.density,
    deckYAt,
  );

  useEffect(() => {
    if (cloud) {
      dispatch(
        setDossier({
          rows: dossier.rows,
          kn: dossier.kn,
          draft: dossier.draft,
          ops: dossier.ops,
          criteria: dossier.criteria,
          weather: dossier.weather,
        }),
      );
    } else {
      dispatch(resetDossier());
    }
  }, [cloud, dossier, dispatch]);

  const ops = dossier.ops;
  const sinkY = ops ? settings.draft - ops.draftMid : 0;
  const trimRad = ops ? Math.atan(ops.tanTrim) : 0;
  const heelRad = ops ? -Math.atan(ops.tanHeel) : 0;

  return (
    <ShipViewer
      ship={shipObject}
      cloud={cloud}
      loading={status === 'loading'}
      error={error}
      sinkY={sinkY}
      trimRad={trimRad}
      heelRad={heelRad}
      waterlineDraft={ops ? ops.draftMid : settings.draft}
    />
  );
}
