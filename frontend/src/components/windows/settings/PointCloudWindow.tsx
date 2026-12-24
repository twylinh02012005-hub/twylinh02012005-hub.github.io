import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSettings, updateSettings, type SettingsState } from '../../../features/settings/settingsSlice';
import { formatCompact } from '../../../utils/math';
import { Button, Slider, Switch } from '../../ui';

interface ToggleRowProps {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

function ToggleRow({ title, hint, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-white/10">
      <div>
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{title}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

export function PointCloudWindow() {
  const settings = useAppSelector(selectSettings);
  const dispatch = useAppDispatch();
  const update = (patch: Partial<SettingsState>) => dispatch(updateSettings(patch));

  return (
    <div className="space-y-4">
      <Slider
        label="Số điểm phân tích trên vỏ"
        min={20_000}
        max={300_000}
        step={10_000}
        value={settings.pointCount}
        onChange={(pointCount) => update({ pointCount })}
        format={formatCompact}
        hint="Lấy đều theo diện tích trên vỏ trơn. Khi kéo nhanh, hình cập nhật chậm hơn thanh trượt một chút."
      />

      <Slider
        label="Bộ điểm số"
        min={1}
        max={50}
        step={1}
        value={settings.samplingSeed}
        onChange={(samplingSeed) => update({ samplingSeed })}
        format={(value) => `#${value}`}
        hint="Mỗi số cho ra một cách rải điểm; cùng số thì ra cùng đám mây điểm."
      />

      <ToggleRow
        title="Hiện lớp điểm trên vỏ"
        hint="Phủ đám mây điểm lên mặt vỏ trơn."
        checked={settings.showPoints}
        onChange={(showPoints) => update({ showPoints })}
      />

      <ToggleRow
        title="Hiện cảng"
        hint="Cầu tàu, bãi container, nhà kho và cẩu bờ."
        checked={settings.showPort}
        onChange={(showPort) => update({ showPort })}
      />

      <ToggleRow
        title="Chuyển động cảng"
        hint="Xe con của cẩu bờ chạy dọc cần cùng container treo."
        checked={settings.portAnimation}
        onChange={(portAnimation) => update({ portAnimation })}
      />

      <ToggleRow
        title="Hiện đường nước"
        hint="Viền mặt phẳng tại mớn nước T quanh thân tàu."
        checked={settings.showWaterline}
        onChange={(showWaterline) => update({ showWaterline })}
      />

      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            update({
              pointCount: 90_000,
              samplingSeed: 7,
              pointSize: 0.22,
              colorMode: 'height',
              showPoints: false,
              showPort: true,
              portAnimation: true,
              showWaterline: true,
            })
          }
        >
          Khôi phục mặc định
        </Button>
      </div>
    </div>
  );
}
