import clsx from 'clsx';
import { formatNumber } from '../../../utils/math';
import { useMemo } from 'react';
import { useAppDispatch } from '../../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { openWindow } from '../../../features/windows/windowsSlice';
import {
  applyLesson,
  clearCargo,
  dischargePort,
  resetStow,
  runAutoStow,
  setBookings,
  setCargoSeed,
} from '../../../features/stowage/stowageSlice';
import {
  bayPlanCapacityTeu,
  BOOKING_WEIGHT,
  containerCapacity,
  type Booking,
} from '../../../services/autoStow';
import { LESSONS } from '../../../services/lessons';
import { PORTS } from '../../../services/stowage';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { Katex } from '../../math/Katex';
import { PassBadge, SectionTitle } from '../../math/FormulaStep';
import { Button, NumberInput } from '../../ui';
import { WarnIcon } from '../../ui/icons';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const inputClass =
  'h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-right text-xs tabular-nums text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100';

export function AutoStowWindow() {
  const dispatch = useAppDispatch();
  const stowage = useCalmStowage();
  const dossier = useCalmDossier();
  const { bookings, containers } = stowage;
  const ops = dossier.ops;
  const capacity = useMemo(() => containerCapacity(true), []);

  const requested = bookings.reduce((s, b) => s + b.count, 0);
  const stats = useMemo(
    () => ({
      byPort: PORTS.map((port) => {
        const items = containers.filter((c) => c.port === port.id);
        return { ...port, count: items.length, tonnes: items.reduce((s, c) => s + c.weight, 0) };
      }),
    }),
    [containers],
  );

  const updateBooking = (index: number, patch: Partial<Booking>) => {
    dispatch(setBookings(bookings.map((b, i) => (i === index ? { ...b, ...patch } : b))));
  };

  const reversed = bookings.filter((b) => b.minWeight > b.maxWeight).map((b) => PORTS.find((p) => p.id === b.port)?.name);
  const imoPass = dossier.criteria.length > 0 && dossier.criteria.every((c) => c.pass);
  const activeLesson = LESSONS.find((l) => l.id === stowage.lessonId) ?? null;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------ Danh sách hàng */}
      <section>
        <SectionTitle aside={<span className="text-[11px] text-slate-500">Tối đa {capacity} container để giữ tầm nhìn buồng lái · {formatNumber(bayPlanCapacityTeu())} TEU nếu xếp kín mọi ô</span>}>
          1. Danh sách hàng theo cảng
        </SectionTitle>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-left text-slate-500 dark:text-slate-400">
              <th className="py-1 font-medium">Cảng dỡ (thứ tự)</th>
              <th className="w-20 py-1 text-right font-medium">Số container</th>
              <th className="w-20 py-1 text-right font-medium"><MathText>{'$w_{\\min}$ (t)'}</MathText></th>
              <th className="w-20 py-1 text-right font-medium"><MathText>{'$w_{\\max}$ (t)'}</MathText></th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking, index) => {
              const port = PORTS.find((p) => p.id === booking.port);
              return (
                <tr key={booking.port}>
                  <td className="py-1 pr-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <span className="size-2.5 rounded-sm" style={{ backgroundColor: port?.color }} />
                      {port?.dischargeOrder}. {port?.name}
                    </span>
                  </td>
                  <td className="py-1 pl-1">
                    <NumberInput
                      min={0}
                      max={bayPlanCapacityTeu()}
                      digits={0}
                      className={inputClass}
                      value={booking.count}
                      aria-label={`Số container đi ${port?.name}`}
                      onCommit={(count) => updateBooking(index, { count })}
                    />
                  </td>
                  <td className="py-1 pl-1">
                    <NumberInput
                      {...BOOKING_WEIGHT}
                      step={0.5}
                      aria-invalid={booking.minWeight > booking.maxWeight}
                      className={clsx(inputClass, booking.minWeight > booking.maxWeight && '!border-rose-500')}
                      value={booking.minWeight}
                      aria-label={`Khối lượng nhỏ nhất ${port?.name}`}
                      onCommit={(minWeight) => updateBooking(index, { minWeight })}
                    />
                  </td>
                  <td className="py-1 pl-1">
                    <NumberInput
                      {...BOOKING_WEIGHT}
                      step={0.5}
                      aria-invalid={booking.minWeight > booking.maxWeight}
                      className={clsx(inputClass, booking.minWeight > booking.maxWeight && '!border-rose-500')}
                      value={booking.maxWeight}
                      aria-label={`Khối lượng lớn nhất ${port?.name}`}
                      onCommit={(maxWeight) => updateBooking(index, { maxWeight })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Tổng {formatNumber(requested)} container{requested > capacity && <span className="text-rose-600"> — vượt mức tối đa, phần dư sẽ để lại</span>}
          </span>
          <label className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            Bộ khối lượng số
            <NumberInput
              min={0}
              max={9999}
              digits={0}
              title="Mỗi số cho ra một bộ khối lượng khác nhau; cùng số thì ra cùng bộ."
              className={clsx(inputClass, '!w-16')}
              value={stowage.cargoSeed}
              onCommit={(seed) => dispatch(setCargoSeed(seed))}
            />
          </label>
        </div>
      </section>

      {/* ------------------------------------------------ Lập sơ đồ */}
      <section>
        <SectionTitle>2. Lập sơ đồ bay</SectionTitle>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Phần mềm tự chọn ô cho từng container và lập sơ đồ bay cân bằng ngang, dọc.
        </p>
        {stowage.placement !== 'auto' && (
          <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            Đang chọn chỉ xếp {stowage.placement === 'hold' ? 'vào hầm' : 'lên boong'} (mục Xếp hàng trong bảng Thao tác). Chọn Tự động để xếp cả hai.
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

      {/* ------------------------------------------------ Kết quả */}
      <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <SectionTitle
          aside={
            ops && (
              <span className="flex gap-1.5">
                <PassBadge pass={imoPass} labels={['IMO 2.2 đạt', 'IMO 2.2 chưa đạt']} />
                {dossier.weather && <PassBadge pass={dossier.weather.pass} labels={['Thời tiết đạt', 'Thời tiết chưa đạt']} />}
              </span>
            )
          }
        >
          Trạng thái hiện tại
        </SectionTitle>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
          {stats.byPort.filter((p) => p.count > 0).map((port) => (
            <span key={port.id} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: port.color }} />
              {port.name}: <b className="tabular-nums">{port.count}</b> container · <Num value={port.tonnes} digits={0} unit="t" />
            </span>
          ))}
        </div>
        {ops && (
          <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 sm:grid-cols-5 dark:text-slate-300">
            <div><dt className="font-sans text-slate-500"><MathText>Δ</MathText></dt><dd><Num value={ops.displacement} digits={0} unit="t" /></dd></div>
            <div><dt className="font-sans text-slate-500"><MathText>T_A / T_F</MathText></dt><dd><Num value={ops.draftStern} /> / <Num value={ops.draftBow} /></dd></div>
            <div><dt className="font-sans text-slate-500"><MathText>KG / FSC</MathText></dt><dd><Num value={ops.kg} /> / <Num value={ops.fsc} /></dd></div>
            <div><dt className="font-sans text-slate-500"><MathText>GM₀</MathText></dt><dd><Num value={ops.gm} unit="m" /></dd></div>
            <div><dt className="font-sans text-slate-500">Nghiêng</dt><dd>{isUnstable(ops.gm) ? UNSTABLE_LABEL : <Num value={ops.heelDeg} digits={1} unit="°" />}</dd></div>
          </dl>
        )}
        <div className="mt-2 flex gap-2">
          <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('stabilityCalc'))}>
            Bảng tính ổn định
          </Button>
          <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('operationImpact'))}>
            Ảnh hưởng thao tác
          </Button>
        </div>
      </section>

      {/* ------------------------------------------------ Cập cảng */}
      <section>
        <SectionTitle>3. Cập cảng — dỡ toàn bộ hàng của cảng</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {stats.byPort.filter((p) => p.id !== 'other').map((port) => (
            <Button
              key={port.id}
              variant="outline"
              size="sm"
              disabled={port.count === 0}
              onClick={() => dispatch(dischargePort(port.id))}
            >
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: port.color }} />
              {port.dischargeOrder}. Dỡ tại {port.name} ({port.count})
            </Button>
          ))}
        </div>
        <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
          <MathText>Dỡ theo đúng thứ tự cảng để không phải đảo hàng. Sau mỗi lần dỡ, xem bảng “Ảnh hưởng thao tác” để thấy Δ, mớn,
          chúi, KG và GM thay đổi.</MathText>
        </p>
      </section>

      {/* ------------------------------------------------ Bài học */}
      <section>
        <SectionTitle>4. Bài học thiết lập sẵn</SectionTitle>
        <div className="space-y-1.5">
          {LESSONS.map((lesson) => {
            const active = lesson.id === stowage.lessonId;
            return (
              <div
                key={lesson.id}
                className={clsx(
                  'rounded-lg border px-3 py-2',
                  active ? 'border-cyan-500/60 bg-cyan-500/[0.06]' : 'border-slate-200 dark:border-white/10',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200"><MathText>{lesson.title}</MathText></p>
                    <p className="text-[10.5px] leading-snug text-slate-500 dark:text-slate-400"><MathText>{lesson.goal}</MathText></p>
                    {lesson.wrong && <p className="mt-0.5 text-[10.5px] font-medium leading-snug text-rose-700 dark:text-rose-300"><WarnIcon /> <MathText>{lesson.wrong}</MathText></p>}
                  </div>
                  <Button variant={active ? 'primary' : 'outline'} size="sm" className="w-[76px] shrink-0 whitespace-nowrap" onClick={() => dispatch(applyLesson(lesson.id))}>
                    {active ? 'Làm lại' : 'Áp dụng'}
                  </Button>
                </div>
                {active && activeLesson && (
                  <div className="mt-2 grid gap-2 border-t border-slate-200 pt-2 text-[11px] sm:grid-cols-2 dark:border-white/10">
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-300">Quan sát</p>
                      <ul className="ml-4 list-disc text-slate-500 dark:text-slate-400">
                        {activeLesson.watch.map((item) => <li key={item}><MathText>{item}</MathText></li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-300">Nhiệm vụ</p>
                      <ul className="ml-4 list-disc text-slate-500 dark:text-slate-400">
                        {activeLesson.tasks.map((item) => <li key={item}><MathText>{item}</MathText></li>)}
                      </ul>
                    </div>
                    <Katex block tex={activeLesson.formula} className="text-[13px] text-slate-700 sm:col-span-2 dark:text-slate-200" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
