import { useCalmDossier } from '../../../../hooks/useCalmStowage';
import type { OpsResult } from '../../../../types/ship';
import { FormulaStep } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { tn } from '../../../math/tex';
import { td, th } from '../../../ui/tableStyles';

const t = String.raw;

/** Ổn định ở góc nghiêng nhỏ. */
export function SmallTab({ ops }: { ops: OpsResult }) {
  const rows = useCalmDossier().smallAngle;
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <FormulaStep
          title="Ổn định ban đầu (φ ≤ 10°–12°)"
          formula={t`GZ = GM_0\,\sin\varphi,\qquad M_h = \Delta\cdot GM_0\,\sin\varphi`}
          note="M (tâm nghiêng) coi như cố định khi nghiêng nhỏ; GM₀ là thước đo ổn định ban đầu."
        />
        <FormulaStep
          title="Công thức thành thẳng (wall-sided, đến ~ 20°)"
          formula={t`GZ = \sin\varphi\left(GM_0 + \tfrac12\,BM_T\tan^2\varphi\right)`}
          note="Kể đến tâm nghiêng dịch lên khi góc tăng — khớp tốt khi mép boong chưa ngập."
        />
      </div>
      <table className="w-full table-fixed border-collapse overflow-hidden rounded-lg border border-slate-200 text-[12px] dark:border-white/10">
        <thead className="bg-slate-100 dark:bg-slate-800">
          <tr>
            <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300"><MathText>φ (°)</MathText></th>
            <th className={th}><MathText>{'$GM_0\\sin\\varphi$'}</MathText></th>
            <th className={th}>Thành thẳng</th>
            <th className={th}><MathText>GZ thực (KN)</MathText></th>
            <th className={th}><MathText>{'Sai lệch $GM_0\\sin\\varphi$'}</MathText></th>
            <th className={th}><MathText>M = Δ·GZ (t·m)</MathText></th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {rows.map((r) => (
            <tr key={r.angle} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
              <td className="px-1.5 py-0.5">{r.angle}</td>
              <td className={td}><Num value={r.gzInitial} digits={3} fixed /></td>
              <td className={td}><Num value={r.gzWallSided} digits={3} fixed /></td>
              <td className={td}><Num value={r.gzKn} digits={3} fixed /></td>
              <td className={td}>{r.gzKn > 1e-6 ? <Num value={((r.gzInitial - r.gzKn) / r.gzKn) * 100} digits={1} unit="%" fixed /> : '—'}</td>
              <td className={td}><Num value={r.moment} digits={0} fixed /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <FormulaStep
        title="Thí dụ tại φ = 5°"
        formula={t`GZ = ${tn(ops.gm, 3)}\times\sin 5^\circ = ${tn(ops.gm * Math.sin((5 * Math.PI) / 180), 4)}\,\mathrm{m},\quad M_h = ${tn(ops.displacement, 0)}\times ${tn(ops.gm * Math.sin((5 * Math.PI) / 180), 4)} = ${tn(ops.displacement * ops.gm * Math.sin((5 * Math.PI) / 180), 0)}\,\mathrm{t\cdot m}`}
      />
      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
        <MathText>GZ thực tính từ KN (quay mặt cắt) không kể TCG. Chênh lệch vài % ở góc rất nhỏ đến từ hai cách tích phân khác nhau (bảng
        tiết diện ngang cho KM và quay mặt cắt cho KN) trên cùng đám mây điểm vỏ; càng nghiêng lớn,</MathText> <MathText>{'$GM_0\\sin\\varphi$'}</MathText> càng sai lệch vì
        tâm nghiêng không còn cố định.
      </p>
    </div>
  );
}
