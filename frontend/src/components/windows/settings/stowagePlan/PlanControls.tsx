import { useAppDispatch } from '../../../../app/hooks';
import { setPlanMode, type PlanMode } from '../../../../features/stowage/stowageSlice';
import { PortPicker } from '../../../cargo/PortPicker';
import { WeightSlider } from '../../../cargo/WeightSlider';
import { Field, SegmentedControl } from '../../../ui';

const MODES: { value: PlanMode; label: string }[] = [
  { value: 'add', label: 'Thêm hàng' },
  { value: 'remove', label: 'Dỡ hàng' },
  { value: 'move', label: 'Di chuyển' },
];

/** Chọn thao tác khi bấm ô, cảng dỡ và khối lượng của container mới. */
export function PlanControls({ mode }: { mode: PlanMode }) {
  const dispatch = useAppDispatch();
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Thao tác">
          <SegmentedControl<PlanMode> value={mode} options={MODES} onChange={(next) => dispatch(setPlanMode(next))} />
        </Field>
        <PortPicker />
      </div>
      {mode === 'add' && <WeightSlider hint="Bấm ô trên sơ đồ để xếp." />}
    </>
  );
}
