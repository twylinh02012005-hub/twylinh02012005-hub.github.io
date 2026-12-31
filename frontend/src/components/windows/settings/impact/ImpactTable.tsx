import clsx from 'clsx';
import { whenUpright } from '../../../../services/impactEstimate';
import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import type { ImpactResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { stripe, tableBox, td, tdText, th, thText } from '../../../ui/tableStyles';

/** Các thông số trước và sau thao tác. */
export function ImpactTable({ impact: { before: b, after: a } }: { impact: ImpactResult }) {
  // Khi GM ≤ 0 góc nghiêng và chu kỳ lắc không xác định: hiện "—".
  const heelNote = isUnstable(a.gm) ? `Sau: ${UNSTABLE_LABEL.toLowerCase()}` : isUnstable(b.gm) ? `Trước: ${UNSTABLE_LABEL.toLowerCase()}` : '+ mạn phải';

  const rows: Array<[string, number, number, number, string]> = [
    ['Lượng chiếm nước Δ (t)', b.displacement, a.displacement, 1, ''],
    ['Mớn trung bình T_M (m)', b.draftMid, a.draftMid, 3, ''],
    ['Mớn lái T_A (m)', b.draftStern, a.draftStern, 3, ''],
    ['Mớn mũi T_F (m)', b.draftBow, a.draftBow, 3, ''],
    ['Độ chúi $t = T_A - T_F$ (m)', b.trimByStern, a.trimByStern, 3, '+ chúi lái'],
    ['KG (m)', b.kg, a.kg, 3, ''],
    ['FSC (m)', b.fsc, a.fsc, 3, ''],
    ['KM (m)', b.kmt, a.kmt, 3, 'theo mớn mới'],
    ['GM₀ (m)', b.gm, a.gm, 3, ''],
    ['LCG từ AP (m)', b.lcgFromAP, a.lcgFromAP, 3, ''],
    ['TCG (m)', b.tcg, a.tcg, 4, '+ mạn phải'],
    ['Góc nghiêng φ (°)', whenUpright(b, b.heelDeg), whenUpright(a, a.heelDeg), 1, heelNote],
    ['Chu kỳ lắc T_φ (s)', whenUpright(b, b.rollPeriod), whenUpright(a, a.rollPeriod), 2, ''],
    ['Mạn khô $f$ (m)', b.freeboard, a.freeboard, 3, ''],
  ];

  return (
    <div className={tableBox}><table className="w-full min-w-[440px] table-fixed border-collapse text-[12px]">
      <thead className="bg-slate-100 dark:bg-slate-800">
        <tr>
          <th className={`w-[32%] ${thText}`}>Thông số</th>
          <th className={th}>Trước</th>
          <th className={th}>Sau</th>
          <th className={th}>Thay đổi</th>
          <th className={thText}>Ghi chú</th>
        </tr>
      </thead>
      <tbody className="text-slate-600 dark:text-slate-300">
        {rows.map(([label, before, after, digits, note]) => {
          const delta = after - before;
          return (
            <tr key={label} className={stripe}>
              <td className={tdText}><MathText>{label}</MathText></td>
              <td className={td}><Num value={before} digits={digits} fixed /></td>
              <td className={td}><Num value={after} digits={digits} fixed /></td>
              <td className={clsx(td, 'font-semibold', Math.abs(delta) >= 0.5 * 10 ** -digits && (delta > 0 ? 'text-sky-700 dark:text-sky-400' : 'text-orange-700 dark:text-orange-400'))}>
                <Num value={delta} digits={digits} signed fixed />
              </td>
              <td className="px-1.5 py-0.5 text-slate-600 dark:text-slate-400"><MathText>{note}</MathText></td>
            </tr>
          );
        })}
      </tbody>
    </table></div>
  );
}
