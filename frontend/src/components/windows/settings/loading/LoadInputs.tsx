import { useAppDispatch, useAppSelector } from '../../../../app/hooks';
import { setBallastFill, setDensity } from '../../../../features/stowage/stowageSlice';
import { WATER_DENSITIES } from '../../../../services/shipConstants';
import { formatNumber } from '../../../../utils/math';
import { Field, Select, Slider } from '../../../ui';

/** Mức nước dằn và tỷ trọng nước ở cảng, dùng chung với bảng điều khiển. */
export function LoadInputs({ ballastWeight }: { ballastWeight: number }) {
  const dispatch = useAppDispatch();
  const fill = useAppSelector((state) => state.stowage.ballastFill);
  const density = useAppSelector((state) => state.stowage.density);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Slider label="Nước dằn (mức đầy két)" min={0} max={100} step={1} value={Math.round(fill * 100)}
        onChange={(value) => dispatch(setBallastFill(value / 100))} format={(value) => `${value}%`} hint={`${formatNumber(ballastWeight, 0)} t nước dằn`} />
      <Field label="Vùng nước tại cảng">
        <Select value={String(density)} onChange={(value) => dispatch(setDensity(Number(value)))}
          options={WATER_DENSITIES.map(([value, name]) => ({ value: String(value), label: `Nước ${name.toLowerCase()} ${formatNumber(value, 3)}` }))} />
      </Field>
    </div>
  );
}
