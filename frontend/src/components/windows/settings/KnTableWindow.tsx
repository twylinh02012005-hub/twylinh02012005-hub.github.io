import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useGzCurve } from '../../../hooks/useGzCurve';
import { useRevealActive } from '../../../hooks/useRevealActive';
import { KN_TABLE_ANGLES } from '../../../services/knTable';
import type { KnRow } from '../../../types/ship';
import { Katex } from '../../math/Katex';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const cell = 'whitespace-nowrap px-2 py-1 text-right first:text-left';

export function KnTableWindow() {
  const { ops, knRows } = useCalmDossier();
  const curve = useGzCurve();
  const boxRef = useRevealActive<HTMLDivElement>(!!curve && knRows.length > 0);
  if (!ops || !curve || knRows.length === 0) return <p className="text-xs text-slate-600 dark:text-slate-300"><MathText>Đang tính bảng KN…</MathText></p>;

  const current: KnRow = { displacement: ops.displacement, draft: ops.draftMid, kn: KN_TABLE_ANGLES.map(curve.kn) };
  const rows = [...knRows, current].sort((a, b) => a.displacement - b.displacement);

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
        <MathText>KN (m) của tàu đang mô phỏng theo lượng chiếm nước và góc nghiêng, tính khi tàu cân bằng, ρ</MathText> <Num value={ops.density} digits={3} unit="t/m³" fixed /><MathText>.
        Dòng tô xanh là trạng thái tải hiện tại; dòng cuối là GZ của trạng thái đó.</MathText>
      </p>
      <div ref={boxRef} className="max-h-[400px] overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10">
        <table className="w-full border-collapse text-[12px] tabular-nums">
          <thead className="sticky top-0 z-[1] bg-slate-100 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th className={cell}><MathText>Δ (t)</MathText></th>
              <th className={cell}><MathText>T (m)</MathText></th>
              {KN_TABLE_ANGLES.map((angle) => <th key={angle} className={cell}>{angle}°</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row === current ? 'current' : row.displacement}
                data-active={row === current || undefined}
                className={row === current
                  ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                  : 'text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]'}
              >
                <td className={cell}><Num value={row.displacement} digits={0} fixed /></td>
                <td className={cell}><Num value={row.draft} fixed /></td>
                {row.kn.map((value, i) => <td key={KN_TABLE_ANGLES[i]} className={cell}><Num value={value} digits={3} fixed /></td>)}
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-100 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <tr>
              <td className={cell} colSpan={2}><MathText>GZ hiện tại (m)</MathText></td>
              {KN_TABLE_ANGLES.map((angle) => (
                <td key={angle} className={cell + (curve.gz(angle) < 0 ? ' text-rose-700 dark:text-rose-400' : '')}><Num value={curve.gz(angle)} digits={3} fixed /></td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
        <Katex tex="GZ = KN - (KG + FSC)\sin\varphi - |TCG|\cos\varphi" className="text-xs" />
      </div>
    </div>
  );
}
