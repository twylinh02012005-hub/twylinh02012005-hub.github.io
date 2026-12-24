import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { setHydroResult } from '../features/hydro/hydroSlice';
import { selectSettings } from '../features/settings/settingsSlice';
import type { PointCloudData } from '../types/ship';
import { useHydrostatics } from './useHydrostatics';

/** Tính thuỷ tĩnh theo mớn nước và KG trong cài đặt, rồi ghi kết quả vào store. */
export function useHydroSync(cloud: PointCloudData | null): void {
  const dispatch = useAppDispatch();
  const { slices, draft, kg } = useAppSelector(selectSettings);
  const { result } = useHydrostatics(cloud, { slices, draft, kg });

  useEffect(() => {
    dispatch(setHydroResult(result));
  }, [result, dispatch]);
}
