import type { momentTable, Moments } from '../../../../services/momentTable';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';

const th = 'px-2.5 py-1 text-right font-semibold';
const td = 'px-2.5 py-1 text-right tabular-nums';

function Cells({ row: r }: { row: Moments }) {
  return (
    <>
      <td className={td}><Num value={r.w} digits={1} fixed /></td>
      <td className={td}><Num value={r.x / r.w} fixed /></td>
      <td className={td}><Num value={r.z / r.w} fixed /></td>
      <td className={td}><Num value={r.y / r.w} digits={3} fixed /></td>
      <td className={td}><Num value={r.x} digits={0} fixed /></td>
      <td className={td}><Num value={r.z} digits={0} fixed /></td>
      <td className={td}><Num value={r.y} digits={0} fixed /></td>
    </>
  );
}

/** Trọng lượng, trọng tâm và mômen theo nhóm; dòng cuối là tổng của tàu. */
export function MomentTable({ rows, total }: ReturnType<typeof momentTable>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[740px] table-fixed border-collapse text-xs [&_tr]:border-b [&_tr]:border-slate-200 dark:[&_tr]:border-white/10">
        <thead>
          <tr>
            <th className="w-[25%] px-2.5 py-1 text-left font-semibold">Khoản mục</th>
            <th className={th}><MathText>$w$ (t)</MathText></th><th className={th}><MathText>LCG (m)</MathText></th><th className={th}><MathText>VCG (m)</MathText></th><th className={th}><MathText>TCG (m)</MathText></th>
            <th className={th}><MathText>{'$w\\cdot LCG$'}</MathText></th><th className={th}><MathText>{'$w\\cdot VCG$'}</MathText></th><th className={th}><MathText>{'$w\\cdot TCG$'}</MathText></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => <tr key={r.label}><td className="px-2.5 py-1">{r.label}</td><Cells row={r} /></tr>)}
          <tr className="font-semibold text-slate-900 dark:text-slate-100"><td className="px-2.5 py-1">Tổng</td><Cells row={total} /></tr>
        </tbody>
      </table>
    </div>
  );
}
