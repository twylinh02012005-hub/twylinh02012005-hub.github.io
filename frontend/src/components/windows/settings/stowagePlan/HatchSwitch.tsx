import { useAppDispatch } from '../../../../app/hooks';
import { setHatchOpen } from '../../../../features/stowage/stowageSlice';
import { Switch } from '../../../ui';

/** Công tắc mở, đóng nắp hầm cho cả tàu. */
export function HatchSwitch({ open }: { open: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-white/10">
      <div>
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">Nắp hầm hàng (phím tắt H)</p>
        <p className="text-[12px] text-slate-600 dark:text-slate-300">
          {open
            ? 'Mở nắp ở các bay chưa có hàng trên boong. Bay có hàng trên boong luôn đóng nắp.'
            : 'Đóng nắp tất cả các bay. Nắp tự mở khi cẩu làm hàng trong hầm của bay đó.'}
        </p>
      </div>
      <Switch checked={open} onChange={(checked) => dispatch(setHatchOpen(checked))} label="Mở nắp hầm" />
    </div>
  );
}
