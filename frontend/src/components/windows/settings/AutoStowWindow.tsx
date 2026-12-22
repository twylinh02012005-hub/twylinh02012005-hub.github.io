import clsx from 'clsx';
import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { openWindow } from '../../../features/windows/windowsSlice';
import {
  applyLesson,
  clearCargo,
  dischargePort,
  resetStow,
  runAutoStow,
  selectStowage,
  setBookings,
  setCargoSeed,
  setStrategy,
} from '../../../features/stowage/stowageSlice';
import {
  STRATEGIES,
  heavyOverLight,
  overstowed,
  totalSlots,
  type Booking,
} from '../../../services/autoStow';
import { LESSONS } from '../../../services/lessons';
import { PORTS } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';
import { Katex } from '../../math/Katex';
import { PassBadge, SectionTitle } from '../../math/FormulaStep';
import { Button } from '../../ui';

const inputClass =
  'h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100';

export function AutoStowWindow() {
  const dispatch = useAppDispatch();
  const stowage = useAppSelector(selectStowage);
  const dossier = useAppSelector(selectDossier);
  const { bookings, containers } = stowage;
  const ops = dossier.ops;
  const capacity = totalSlots();

  const requested = bookings.reduce((s, b) => s + b.count, 0);
  const stats = useMemo(
    () => ({
      overstow: overstowed(containers).length,
      heavyOverLight: heavyOverLight(containers),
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

  const imoPass = dossier.criteria.length > 0 && dossier.criteria.every((c) => c.pass);
  const activeLesson = LESSONS.find((l) => l.id === stowage.lessonId) ?? null;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------ Danh sách hàng */}
      <section>
        <SectionTitle aside={<span className="text-[11px] text-slate-500">Sức chứa {capacity} FEU ({capacity * 2} TEU)</span>}>
          1. Danh sách hàng theo cảng (booking)
        </SectionTitle>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-left text-slate-500 dark:text-slate-400">
              <th className="py-1 font-medium">Cảng dỡ (thứ tự)</th>
              <th className="w-20 py-1 text-right font-medium">Số FEU</th>
              <th className="w-20 py-1 text-right font-medium">w min (t)</th>
              <th className="w-20 py-1 text-right font-medium">w max (t)</th>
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
                    <input
                      type="number"
                      min={0}
                      max={capacity}
                      className={inputClass}
                      value={booking.count}
                      aria-label={`Số container đi ${port?.name}`}
                      onChange={(e) => updateBooking(index, { count: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                    />
                  </td>
                  <td className="py-1 pl-1">
                    <input
                      type="number"
                      min={2}
                      max={32}
                      step={0.5}
                      className={inputClass}
                      value={booking.minWeight}
                      aria-label={`Khối lượng nhỏ nhất ${port?.name}`}
                      onChange={(e) => updateBooking(index, { minWeight: Number(e.target.value) || 0 })}
                    />
                  </td>
                  <td className="py-1 pl-1">
                    <input
                      type="number"
                      min={2}
                      max={32}
                      step={0.5}
                      className={inputClass}
                      value={booking.maxWeight}
                      aria-label={`Khối lượng lớn nhất ${port?.name}`}
                      onChange={(e) => updateBooking(index, { maxWeight: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Tổng {requested} FEU{requested > capacity && <span className="text-rose-600"> — vượt sức chứa, phần dư không xếp được</span>}
          </span>
          <label className="inline-flex items-center gap-1.5">
            Hạt giống khối lượng
            <input
              type="number"
              className={clsx(inputClass, 'w-16')}
              value={stowage.cargoSeed}
              onChange={(e) => dispatch(setCargoSeed(Math.round(Number(e.target.value) || 0)))}
            />
          </label>
        </div>
      </section>

      {/* ------------------------------------------------ Chiến lược */}
      <section>
        <SectionTitle>2. Nguyên tắc xếp hàng</SectionTitle>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {STRATEGIES.map((strategy) => (
            <button
              key={strategy.value}
              type="button"
              onClick={() => dispatch(setStrategy(strategy.value))}
              className={clsx(
                'rounded-lg border px-2.5 py-2 text-left transition-colors',
                stowage.strategy === strategy.value
                  ? 'border-cyan-500/70 bg-cyan-500/10'
                  : 'border-slate-200 hover:border-cyan-500/40 dark:border-white/10',
              )}
            >
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{strategy.label}</p>
              <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">{strategy.description}</p>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          Thuật toán xếp theo lớp từ dưới lên (hầm 02 → 08, boong 82 → 90). Mỗi container chọn ô có hàm chi phí nhỏ nhất
          để giữ tàu cân bằng ngang và dọc:
        </p>
        <Katex
          block
          className="text-[12px] text-slate-600 dark:text-slate-300"
          tex="J = \dfrac{\left|\sum w_i y_i\right|}{W\cdot B/2} + \dfrac{\left|LCG - LCB\right|}{L/2}"
        />
        <div className="mt-1 flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => dispatch(runAutoStow({ targetLcg: ops?.lcbFromAP }))}>
            Xếp hàng tự động
          </Button>
          <Button variant="outline" size="sm" onClick={() => dispatch(clearCargo())}>
            Dỡ hết hàng
          </Button>
          <Button variant="ghost" size="sm" onClick={() => dispatch(resetStow())}>
            Khôi phục mẫu
          </Button>
          <Button variant="ghost" size="sm" onClick={() => dispatch(openWindow('bayPlan'))}>
            Mở Bay Plan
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
              {port.name}: <b className="font-mono">{port.count}</b> FEU · {formatNumber(port.tonnes, 0)} t
            </span>
          ))}
          <span>Hàng bị đè: <b className={stats.overstow ? 'text-rose-600' : ''}>{stats.overstow}</b></span>
          <span>Nặng trên nhẹ: <b>{stats.heavyOverLight}</b></span>
        </div>
        {ops && (
          <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-600 sm:grid-cols-5 dark:text-slate-300">
            <div><dt className="font-sans text-slate-500">Δ</dt><dd>{formatNumber(ops.displacement, 0)} t</dd></div>
            <div><dt className="font-sans text-slate-500">T_A / T_F</dt><dd>{formatNumber(ops.draftStern, 2)} / {formatNumber(ops.draftBow, 2)}</dd></div>
            <div><dt className="font-sans text-slate-500">KG / FSC</dt><dd>{formatNumber(ops.kg, 2)} / {formatNumber(ops.fsc, 2)}</dd></div>
            <div><dt className="font-sans text-slate-500">GM₀</dt><dd>{formatNumber(ops.gm, 2)} m</dd></div>
            <div><dt className="font-sans text-slate-500">Nghiêng</dt><dd>{formatNumber(ops.heelDeg, 1)}°</dd></div>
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
          Dỡ theo đúng thứ tự cảng để không phải đảo hàng. Sau mỗi lần dỡ, xem bảng “Ảnh hưởng thao tác” để thấy Δ, mớn,
          chúi, KG và GM thay đổi.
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
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{lesson.title}</p>
                    <p className="text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">{lesson.goal}</p>
                  </div>
                  <Button variant={active ? 'primary' : 'outline'} size="sm" onClick={() => dispatch(applyLesson(lesson.id))}>
                    {active ? 'Làm lại' : 'Áp dụng'}
                  </Button>
                </div>
                {active && activeLesson && (
                  <div className="mt-2 grid gap-2 border-t border-slate-200 pt-2 text-[11px] sm:grid-cols-2 dark:border-white/10">
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-300">Quan sát</p>
                      <ul className="ml-4 list-disc text-slate-500 dark:text-slate-400">
                        {activeLesson.watch.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-300">Nhiệm vụ</p>
                      <ul className="ml-4 list-disc text-slate-500 dark:text-slate-400">
                        {activeLesson.tasks.map((item) => <li key={item}>{item}</li>)}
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
