import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { setNewWeight } from '../../features/stowage/stowageSlice';
import { formatNumber } from '../../utils/math';
import { Slider } from '../ui';

/** Khối lượng của container sắp xếp; đang chọn ngẫu nhiên thì khóa thanh trượt. */
export function WeightSlider({ hint }: { hint?: string }) {
  const dispatch = useAppDispatch();
  const weight = useAppSelector((state) => state.stowage.newWeight);
  const random = useAppSelector((state) => state.stowage.randomWeight);
  return (
    <Slider label="Khối lượng container mới" min={4} max={30} step={0.5} value={weight} disabled={random} hint={hint}
      onChange={(value) => dispatch(setNewWeight(value))}
      format={(value) => (random ? 'Ngẫu nhiên 4–28 t' : `${formatNumber(value, 1)} t`)} />
  );
}
