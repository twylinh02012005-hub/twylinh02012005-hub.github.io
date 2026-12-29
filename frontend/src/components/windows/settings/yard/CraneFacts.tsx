import { STS_CRANE } from '../../../../services/shipConstants';
import { Num } from '../../../math/Num';

const { apexY, rails, boomX, boomLength } = STS_CRANE;
const FACTS: [string, number][] = [
  ['Đỉnh tháp trên mặt cầu', apexY],
  ['Tầm với từ ray ngoài', rails[0] - (boomX - boomLength / 2)],
  ['Khẩu độ ray', rails[1] - rails[0]],
];

/** Kích thước chính của cẩu bờ, lấy từ mô hình 3D. */
export function CraneFacts() {
  return (
    <dl className="grid grid-cols-3 gap-2 text-[11px]">
      {FACTS.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-slate-900/5 px-2.5 py-1.5 dark:bg-white/[0.03]">
          <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
          <dd className="font-semibold text-slate-800 dark:text-slate-100"><Num value={value} digits={1} unit="m" fixed /></dd>
        </div>
      ))}
    </dl>
  );
}
