import { WEATHER_STANDARD } from '../../../../services/weatherCriterion';
import type { WeatherResult } from '../../../../types/ship';
import { PassBadge } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';

/** Kết quả tiêu chuẩn thời tiết: góc nghiêng, cánh tay đòn gió và hai diện tích. */
export function WeatherSummary({ weather: w }: { weather: WeatherResult }) {
  const rows: [label: string, value: number, digits: number, unit: string, limit?: number][] = [
    ['φ₀ / giới hạn', w.phi0, 1, '°', w.phi0Limit],
    ['φ₁ (góc lắc)', w.phi1, 0, '°'],
    ['lw1', w.lw1, 3, 'm'],
    ['lw2', w.lw2, 3, 'm'],
    ['$a$ (gió)', w.areaA, 3, 'm·rad'],
    ['$b$ (khôi phục)', w.areaB, 3, 'm·rad'],
  ];
  return (
    <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Tiêu chuẩn thời tiết theo {WEATHER_STANDARD}</h3>
        <PassBadge pass={w.pass} />
      </div>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 @min-[420px]:grid-cols-2 dark:text-slate-300">
        {rows.map(([label, value, digits, unit, limit]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt><MathText>{label}</MathText></dt>
            <dd><Num value={value} digits={digits} unit={unit} fixed />{limit !== undefined && <> / <Num value={limit} digits={digits} unit={unit} fixed /></>}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>{'φ₀: góc nghiêng dưới gió ổn định lw1; $\\varphi_1 = 109\\,k\\,X_1 X_2\\sqrt{r\\,S}$, làm tròn đến độ. Diện tích hứng gió gồm mạn khô, nắp hầm, chồng container trên boong, thượng tầng và vật nhỏ ($P$ = 504 Pa). Đạt khi b ≥ a và φ₀ không vượt giới hạn. Xem chi tiết trong “Bảng tính ổn định”.'}</MathText>
      </p>
    </section>
  );
}
