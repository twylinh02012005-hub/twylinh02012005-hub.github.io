import { useMemo } from 'react';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useGzCurve } from '../../../hooks/useGzCurve';
import { KnChart, type KnPoint } from '../../charts/KnChart';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { stripe, tableBox, thead } from '../../ui/tableStyles';

const cell = 'px-2 py-1 text-right first:text-left';

function KnTable({ points }: { points: KnPoint[] }) {
  return (
    <div className={`max-h-[300px] ${tableBox}`}>
      <table className="w-full border-collapse text-[12px] tabular-nums text-slate-600 dark:text-slate-300">
        <thead className={thead}>
          <tr>{['φ (°)', 'KN (m)', 'GZ (m)'].map((label) => <th key={label} className={`${cell} font-semibold`}><MathText>{label}</MathText></th>)}</tr>
        </thead>
        <tbody>
          {points.map(({ angle, kn, gz }) => (
            <tr key={angle} className={stripe}>
              <td className={cell}><Num value={angle} digits={0} fixed /></td>
              <td className={cell}><Num value={kn} digits={3} fixed /></td>
              <td className={`${cell} font-medium ${gz > -0.005 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}><Num value={gz} digits={3} fixed /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KnCurveWindow() {
  const { ops, cargoKn, criteria, gzCriteria } = useCalmDossier();
  // GZ đã trừ hiệu chỉnh mặt thoáng và độ lệch ngang, cùng đường cong với thẻ Ổn định.
  const curve = useGzCurve();
  const points = useMemo(() => (curve ? cargoKn.map(({ angle, kn }) => ({ angle, kn, gz: curve.gz(angle) })) : []), [curve, cargoKn]);

  if (!ops || points.length === 0) {
    return <p className="text-xs text-slate-600 dark:text-slate-300"><MathText>Đang tính đường cong KN…</MathText></p>;
  }
  const highest = points.reduce((best, p) => (p.gz > best.gz ? p : best), points[0]);
  const peak = {
    angle: criteria.find((c) => c.id === 'phimax')?.value ?? highest.angle,
    gz: gzCriteria.find((c) => c.id === 'gzmax')?.value ?? highest.gz,
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
        <MathText>Trạng thái tải hiện tại: Δ =</MathText> <Num value={ops.displacement} digits={0} unit="t" fixed /><MathText>, mớn tại LCF</MathText> <Num value={ops.draftMid} unit="m" fixed /><MathText>,
        KG hiệu chỉnh</MathText> <Num value={ops.kgCorr} unit="m" fixed /><MathText>{'. KN tính bằng cách quay mặt cắt thân tàu ở cùng thể tích ngập; $GZ = KN - (KG + FSC)\\sin\\varphi - |TCG|\\cos\\varphi$.'}</MathText>
      </p>

      <KnChart points={points} peak={peak} />
      <KnTable points={points} />
    </div>
  );
}
