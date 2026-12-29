import { useDeferredValue, useEffect } from 'react';
import { useAppDispatch, useAppSelector, useAppStore } from '../app/hooks';
import { startLoadingEngine } from '../features/dossier/loadingEngine';
import { setShipModel } from '../features/ship/shipSlice';
import { useShipPointCloud, type ShipSceneState } from './useShipPointCloud';

/** Dựng tàu theo mật độ điểm và seed trong cài đặt, ghi thông tin mô hình vào store và chạy bộ tính trên vỏ tàu đó. */
export function useShipModel(): ShipSceneState {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  // Giữ thanh trượt mượt: lấy mẫu lại trên giá trị đã defer.
  const pointCount = useDeferredValue(useAppSelector((state) => state.settings.pointCount));
  const seed = useDeferredValue(useAppSelector((state) => state.settings.samplingSeed));
  const model = useShipPointCloud({ pointCount, seed });
  const { status, error, meta, cloud, sampleMs, hullGeometry, deckYAt } = model;

  useEffect(() => {
    dispatch(setShipModel({ status, error, meta, sampleMs, cloudBounds: cloud?.bounds ?? null, pointCount: cloud?.count ?? 0 }));
  }, [status, error, meta, cloud, sampleMs, dispatch]);

  useEffect(
    () => (cloud ? startLoadingEngine(store, { cloud, hullGeometry, deckYAt }) : undefined),
    [store, cloud, hullGeometry, deckYAt],
  );

  return model;
}
