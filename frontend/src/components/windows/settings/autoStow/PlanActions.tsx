import { useAppDispatch, useAppSelector } from '../../../../app/hooks';
import { clearCargo, resetStow, runAutoStow } from '../../../../features/stowage/stowageSlice';
import { openWindow } from '../../../../features/windows/windowsSlice';
import type { Booking } from '../../../../services/autoStow';
import { PORTS } from '../../../../services/stowage';
import { SectionTitle } from '../../../math/FormulaStep';
import { Button } from '../../../ui';

/** Nút lập sơ đồ và lời nhắc khi thiết lập chưa xếp được. */
export function PlanActions({ bookings }: { bookings: Booking[] }) {
  const dispatch = useAppDispatch();
  const placement = useAppSelector((state) => state.stowage.placement);
  const reversed = bookings.filter((b) => b.minWeight > b.maxWeight).map((b) => PORTS.find((p) => p.id === b.port)?.name);

  return (
    <section>
      <SectionTitle>2. Lập sơ đồ bay</SectionTitle>
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Phần mềm tự chọn ô cho từng container và lập sơ đồ bay cân bằng ngang, dọc.
      </p>
      {placement !== 'auto' && (
        <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
          Đang chọn chỉ xếp {placement === 'hold' ? 'vào hầm' : 'lên boong'} (mục Xếp hàng trong bảng Thao tác). Chọn Tự động để xếp cả hai.
        </p>
      )}
      {reversed.length > 0 && (
        <p role="alert" className="mt-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
          Khối lượng nhỏ nhất đang lớn hơn lớn nhất ở hàng đi {reversed.join(', ')}. Sửa lại để xếp được.
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        <Button variant="primary" size="sm" disabled={reversed.length > 0} onClick={() => dispatch(runAutoStow())}>
          Xếp hàng tự động
        </Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(clearCargo())}>
          Dỡ hết hàng
        </Button>
        <Button variant="ghost" size="sm" onClick={() => dispatch(resetStow())}>
          Về tàu dằn
        </Button>
        <Button variant="ghost" size="sm" onClick={() => dispatch(openWindow('bayPlan'))}>
          Mở mặt cắt bay
        </Button>
      </div>
    </section>
  );
}
