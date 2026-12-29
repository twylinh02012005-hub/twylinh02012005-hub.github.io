import { useAppDispatch, useAppSelector } from '../../../../app/hooks';
import { setCargoOptions } from '../../../../features/stowage/stowageSlice';
import { useUi } from '../../../../hooks/useUi';
import { PortPicker } from '../../../cargo/PortPicker';
import { WeightSlider } from '../../../cargo/WeightSlider';
import { Button, Field, SegmentedControl } from '../../../ui';

const LABELS = [
  { value: 'weight', label: 'Khối lượng (t)' },
  { value: 'port', label: 'Cảng dỡ' },
  { value: 'code', label: 'Row·Tier' },
] as const;
const CLICKS = [
  { value: 'select', label: 'Xem/chọn' },
  { value: 'load', label: 'Xếp hàng' },
  { value: 'move', label: 'Di chuyển' },
] as const;

/** Cỡ, cảng dỡ và khối lượng của container sắp xếp. */
function LoadOptions() {
  const dispatch = useAppDispatch();
  const size = useAppSelector((state) => state.stowage.feet);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex gap-2 sm:col-span-2">
        {([20, 40] as const).map((feet) => (
          <Button key={feet} size="sm" variant="outline" active={size === feet} onClick={() => dispatch(setCargoOptions({ feet }))}>{feet} ft</Button>
        ))}
      </div>
      <PortPicker />
      <WeightSlider />
    </div>
  );
}

/** Chọn chữ ghi trong ô và việc làm khi bấm ô. */
export function BayPlanControls() {
  const [labels, setLabels] = useUi('bayPlanLabels');
  const [click, setClick] = useUi('bayPlanClick');
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nội dung trong ô"><SegmentedControl value={labels} options={LABELS} onChange={setLabels} /></Field>
        <Field label="Khi bấm vào ô"><SegmentedControl value={click} options={CLICKS} onChange={setClick} /></Field>
      </div>
      {click === 'load' && <LoadOptions />}
    </>
  );
}
