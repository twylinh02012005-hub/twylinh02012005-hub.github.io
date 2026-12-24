import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { HULL_DRAFT_MAX, HULL_KG_MAX } from '../../services/shipConstants';
import { formatCompact, formatFixed } from '../../utils/math';
import { Slider } from '../ui';

/** Khối tham số dùng chung: card “Tham số” trong Sidebar và cửa sổ popup Tham số. */
export function ParametersPanel() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);

  return (
    <div className="space-y-3.5">
      <Slider
        label="Mớn nước $T$"
        min={0}
        max={HULL_DRAFT_MAX}
        step={0.1}
        value={Math.min(settings.draft, HULL_DRAFT_MAX)}
        onChange={(draft) => dispatch(updateSettings({ draft }))}
        format={(value) => `${formatFixed(value, 1)} m`}
      />
      <Slider
        label="KG · trọng tâm"
        min={0}
        max={HULL_KG_MAX}
        step={0.1}
        value={Math.min(settings.kg, HULL_KG_MAX)}
        onChange={(kg) => dispatch(updateSettings({ kg }))}
        format={(value) => `${formatFixed(value, 1)} m`}
      />
      <Slider
        label="Số lát cắt"
        min={16}
        max={160}
        step={8}
        value={settings.slices}
        onChange={(slices) => dispatch(updateSettings({ slices }))}
      />
      <Slider
        label="Số điểm mục tiêu"
        min={20_000}
        max={300_000}
        step={10_000}
        value={settings.pointCount}
        onChange={(pointCount) => dispatch(updateSettings({ pointCount }))}
        format={formatCompact}
      />
    </div>
  );
}
