import { sumMoments } from '../../../../services/momentTable';
import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { stripe, tableBox, td, tdText, th, thead, thText } from '../../../ui/tableStyles';

/** Từng hạng mục trọng lượng với trọng tâm và mômen; dòng cuối là tổng của `items`. `rows`: các dòng hiện ra, có thể gồm cả bay chưa có hàng. */
export function ItemsTable({ items, rows }: { items: OpsResult['items']; rows: OpsResult['items'] }) {
  const sum = sumMoments(items);
  return (
    <div className={`max-h-[320px] ${tableBox}`}>
      <table className="w-full min-w-[690px] table-fixed border-collapse text-[12px]">
        <thead className={thead}>
          <tr>
            <th className={`w-[27%] ${thText}`}>Hạng mục</th>
            <th className={th}><MathText>$w$ (t)</MathText></th>
            <th className={th}><MathText>LCG (m)</MathText></th>
            <th className={th}><MathText>VCG (m)</MathText></th>
            <th className={th}><MathText>TCG (m)</MathText></th>
            <th className={th}><MathText>{'$w\\cdot LCG$'}</MathText></th>
            <th className={th}><MathText>{'$w\\cdot VCG$'}</MathText></th>
            <th className={th}><MathText>{'$w\\cdot TCG$'}</MathText></th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {rows.map((item) => (
            <tr key={item.id} className={stripe}>
              <td className={tdText}>
                <MathText>{item.label}</MathText>
                {item.count ? <span className="text-slate-500 dark:text-slate-400"> ({item.count})</span> : null}
              </td>
              <td className={td}><Num value={item.weight} digits={1} fixed /></td>
              <td className={td}><Num value={item.lcgFromAP} fixed /></td>
              <td className={td}><Num value={item.vcg} fixed /></td>
              <td className={td}><Num value={item.tcg} fixed /></td>
              <td className={td}><Num value={item.weight * item.lcgFromAP} digits={0} fixed /></td>
              <td className={td}><Num value={item.weight * item.vcg} digits={0} fixed /></td>
              <td className={td}><Num value={item.weight * item.tcg} digits={0} fixed /></td>
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 bg-slate-100 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <tr>
            <td className="px-1.5 py-1">Tổng <MathText>{'$\\Sigma$'}</MathText></td>
            <td className={td}><Num value={sum.w} digits={1} fixed /></td>
            <td className={td}><Num value={sum.x / sum.w} digits={3} fixed /></td>
            <td className={td}><Num value={sum.z / sum.w} digits={3} fixed /></td>
            <td className={td}><Num value={sum.y / sum.w} digits={3} fixed /></td>
            <td className={td}><Num value={sum.x} digits={0} fixed /></td>
            <td className={td}><Num value={sum.z} digits={0} fixed /></td>
            <td className={td}><Num value={sum.y} digits={0} fixed /></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
