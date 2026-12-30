import clsx from 'clsx';
import { useAppDispatch, useAppSelector } from '../../../../app/hooks';
import { setBookings, setCargoSeed } from '../../../../features/stowage/stowageSlice';
import { bayPlanCapacityTeu, BOOKING_WEIGHT, containerCapacity, type Booking } from '../../../../services/autoStow';
import { PORTS } from '../../../../services/stowage';
import { formatNumber } from '../../../../utils/math';
import { SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { NumberInput } from '../../../ui';
import { PortDot } from '../../../ui/PortDot';

const INPUT = 'h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-right text-xs tabular-nums text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100';
/** Số ô không đổi theo hàng đang có nên chỉ tính một lần. */
let capacity: number | undefined;

/** Một dòng: số container và khoảng khối lượng của hàng đi một cảng. */
function BookingRow({ booking, onChange }: { booking: Booking; onChange: (patch: Partial<Booking>) => void }) {
  const port = PORTS.find((p) => p.id === booking.port);
  const reversed = booking.minWeight > booking.maxWeight;
  const weight = { ...BOOKING_WEIGHT, step: 0.5, 'aria-invalid': reversed, className: clsx(INPUT, reversed && '!border-rose-500') };
  return (
    <tr>
      <td className="py-1 pr-2">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700 dark:text-slate-200">
          <PortDot color={port?.color} />{port?.dischargeOrder}. {port?.name}
        </span>
      </td>
      <td className="py-1 pl-1">
        <NumberInput min={0} max={bayPlanCapacityTeu()} digits={0} className={INPUT} value={booking.count}
          aria-label={`Số container đi ${port?.name}`} onCommit={(count) => onChange({ count })} />
      </td>
      <td className="py-1 pl-1">
        <NumberInput {...weight} value={booking.minWeight} aria-label={`Khối lượng nhỏ nhất ${port?.name}`} onCommit={(minWeight) => onChange({ minWeight })} />
      </td>
      <td className="py-1 pl-1">
        <NumberInput {...weight} value={booking.maxWeight} aria-label={`Khối lượng lớn nhất ${port?.name}`} onCommit={(maxWeight) => onChange({ maxWeight })} />
      </td>
    </tr>
  );
}

/** Danh sách hàng cần xếp theo từng cảng dỡ. */
export function BookingsTable({ bookings }: { bookings: Booking[] }) {
  const dispatch = useAppDispatch();
  const seed = useAppSelector((state) => state.stowage.cargoSeed);
  const limit = (capacity ??= containerCapacity(true));
  const requested = bookings.reduce((sum, b) => sum + b.count, 0);

  return (
    <section>
      <SectionTitle>1. Danh sách hàng theo cảng</SectionTitle>
      <p className="-mt-1 mb-1 text-[12px] text-slate-600 dark:text-slate-300">
        Tối đa {limit} container để giữ tầm nhìn buồng lái · {formatNumber(bayPlanCapacityTeu())} TEU nếu xếp kín mọi ô
      </p>
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left align-bottom text-slate-600 dark:text-slate-300">
            <th className="py-1 font-medium">Cảng dỡ (thứ tự)</th>
            <th className="w-20 py-1 text-right font-medium">Số container</th>
            <th className="w-20 py-1 text-right font-medium"><MathText>{'$w_{\\min}$ (t)'}</MathText></th>
            <th className="w-20 py-1 text-right font-medium"><MathText>{'$w_{\\max}$ (t)'}</MathText></th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking, index) => (
            <BookingRow key={booking.port} booking={booking} onChange={(patch) => dispatch(setBookings(bookings.map((b, i) => (i === index ? { ...b, ...patch } : b))))} />
          ))}
        </tbody>
      </table>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] text-slate-600 dark:text-slate-300">
        <span>
          Tổng {formatNumber(requested)} container{requested > limit && <span className="text-rose-700 dark:text-rose-400"> — vượt mức tối đa, phần dư sẽ để lại</span>}
        </span>
        <label className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
          Bộ khối lượng số
          <NumberInput min={0} max={9999} digits={0} title="Mỗi số cho ra một bộ khối lượng khác nhau; cùng số thì ra cùng bộ."
            className={clsx(INPUT, '!w-16')} value={seed} onCommit={(next) => dispatch(setCargoSeed(next))} />
        </label>
      </div>
    </section>
  );
}
