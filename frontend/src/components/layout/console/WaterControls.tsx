import { useAppDispatch } from '../../../app/hooks';
import { clearCargo, setBerthDepth, setDensity } from '../../../features/stowage/stowageSlice';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { BERTH_DEPTH, BERTH_RANGE, WATER_DENSITIES } from '../../../services/shipConstants';
import { formatFixed, formatNumber } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { NumberInput } from '../../ui/NumberInput';
import { EmptyBallastChoice } from './EmptyBallastChoice';
import { SavedPlans } from './SavedPlans';

/** Thẻ Vùng nước tại cảng: tỷ trọng, độ sâu bến; kèm dỡ hết hàng và lưu phương án. */
export function WaterControls() {
  const dispatch = useAppDispatch();
  const { density, berthDepth } = useCalmStowage();
  const { clearance } = useCalmDossier();
  const known = WATER_DENSITIES.some(([value]) => value === density);
  return <>
    <label><MathText>Tỷ trọng (t/m³)</MathText><select value={density} onChange={(e) => dispatch(setDensity(+e.target.value))}>
      {[...WATER_DENSITIES, ...(known ? [] : [[density, 'Tùy chỉnh'] as const])].map(([value, name]) => <option key={value} value={value}>{name} · {formatFixed(value, 3)}</option>)}</select></label>
    <label><MathText>Độ sâu cầu bến (m)</MathText>
      <NumberInput value={berthDepth} min={BERTH_RANGE.min} max={BERTH_RANGE.max} step={0.1} onCommit={(depth) => dispatch(setBerthDepth(depth))} />
    </label>
    <small>Khoảng nước dưới ki hiện tại {clearance === null ? '—' : <Num value={clearance} unit="m" />}.{Math.abs(berthDepth - BERTH_DEPTH) > 0.05 && <MathText>{` Hình 3D vẫn vẽ đáy sâu ${formatNumber(BERTH_DEPTH, 1)} m.`}</MathText>}</small>
    <EmptyBallastChoice />
    <button onClick={() => dispatch(clearCargo())}>Dỡ toàn bộ hàng</button>
    <SavedPlans />
  </>;
}
