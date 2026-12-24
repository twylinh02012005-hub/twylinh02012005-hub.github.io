import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  selectSettings,
  updateSettings,
  type ColorMode,
  type Theme,
} from '../../../features/settings/settingsSlice';
import { formatFixed } from '../../../utils/math';
import { Field, SegmentedControl, Slider, Switch } from '../../ui';

export function AppearanceWindow() {
  const settings = useAppSelector(selectSettings);
  const dispatch = useAppDispatch();

  return (
    <div className="space-y-4">
      <Field label="Chủ đề">
        <SegmentedControl<Theme>
          value={settings.theme}
          options={[
            { value: 'dark', label: 'Tối' },
            { value: 'light', label: 'Sáng' },
          ]}
          onChange={(theme) => dispatch(updateSettings({ theme }))}
        />
      </Field>

      <Field label="Màu đám mây điểm" hint="Màu theo chiều cao giúp đọc dạng thân tàu nhanh hơn.">
        <SegmentedControl<ColorMode>
          value={settings.colorMode}
          options={[
            { value: 'height', label: 'Theo chiều cao' },
            { value: 'uniform', label: 'Một màu' },
          ]}
          onChange={(colorMode) => dispatch(updateSettings({ colorMode }))}
        />
      </Field>

      <Slider
        label="Kích thước điểm"
        min={0.04}
        max={0.5}
        step={0.01}
        value={settings.pointSize}
        onChange={(pointSize) => dispatch(updateSettings({ pointSize }))}
        format={(value) => formatFixed(value, 2)}
      />

      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-white/10">
        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">Tự xoay mô hình</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Chỉ bật vòng lặp khi cần thiết.
          </p>
        </div>
        <Switch
          checked={settings.autoRotate}
          onChange={(autoRotate) => dispatch(updateSettings({ autoRotate }))}
          label="Tự xoay mô hình"
        />
      </div>
    </div>
  );
}
