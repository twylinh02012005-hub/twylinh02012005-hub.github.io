import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { setNewWeight } from '../../features/stowage/stowageSlice';
import { MAX_GROSS, payloadOf, RANDOM_WEIGHT, snapWeight, TARE } from '../../services/containerWeight';
import { formatNumber } from '../../utils/math';
import { Slider } from '../ui';

/** Khối lượng của container sắp xếp; đang chọn ngẫu nhiên thì khóa thanh trượt. */
export function WeightSlider({ hint }: { hint?: string }) {
  const dispatch = useAppDispatch();
  const weight = useAppSelector((state) => state.stowage.newWeight);
  const feet = useAppSelector((state) => state.stowage.feet);
  const random = useAppSelector((state) => state.stowage.randomWeight);
  return (
    <Slider label="Khối lượng cả vỏ của container mới" min={TARE[feet]} max={MAX_GROSS} step="any" value={weight} disabled={random} hint={hint}
      onChange={(value) => dispatch(setNewWeight(snapWeight(value, feet)))}
      format={(value) => (random
        ? `Ngẫu nhiên ${RANDOM_WEIGHT.min}–${RANDOM_WEIGHT.max} t`
        : `${formatNumber(value)} t (hàng ${formatNumber(payloadOf(value, feet))} t)`)} />
  );
}
