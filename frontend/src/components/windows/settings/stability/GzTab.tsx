import { useCalmDossier } from '../../../../hooks/useCalmStowage';
import { firstRoot, maxOf, type GzCurve } from '../../../../services/gzCurve';
import type { OpsResult } from '../../../../types/ship';
import { formatNumber } from '../../../../utils/math';
import { GzChart } from '../../../charts/GzChart';
import { PassBadge, SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';

/** Đường cong GZ và tiêu chí IMO. */
export function GzTab({ ops, curve, stacked }: { ops: OpsResult; curve: GzCurve; stacked?: boolean }) {
  const dossier = useCalmDossier();
  const maxPoint = maxOf(curve.gz, 0, curve.maxAngle).angle;
  const rad = 180 / Math.PI;
  const zeroAngle = firstRoot(curve.gz, Math.max(maxPoint, 1), 80);

  return (
    // Đủ rộng: đồ thị bên trái, bảng tiêu chí bên phải, cao bằng nhau. Hẹp: bảng xuống dưới.
    <div className="@container"><div className={`grid max-w-[1280px] gap-3 ${stacked ? '' : '@min-[760px]:grid-cols-[minmax(0,1fr)_428px]'}`}>
      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200"><MathText>Cánh tay đòn ổn định GZ theo góc nghiêng</MathText></h3>
        <GzChart
          ariaLabel="Đường cong GZ của trạng thái xếp hàng"
          xMin={0} xMax={70}
          lines={[{ label: 'GZ(φ)', color: '#0e7490', fn: curve.gz }, { label: 'Tiếp tuyến GM₀', color: '#64748b', dashed: true, fn: (a) => (ops.gm * a) / rad, to: 65 }]}
          areas={[{ label: '0–30°', color: '#0e7490', from: 0, to: 30, upper: curve.gz, lower: () => 0 }, { label: '30–40°', color: '#eab308', from: 30, to: 40, upper: curve.gz, lower: () => 0 }]}
          verticals={[{ angle: 30, label: '30°' }, { angle: 40, label: '40°' }]}
          markers={curve.gz(maxPoint) <= 0 ? [] : [{ angle: maxPoint, value: curve.gz(maxPoint), label: `GZmax ${formatNumber(curve.gz(maxPoint), 2)} m` }]}
          height={stacked ? 170 : 210}
        />
        <p className="mt-1 text-[13.2px] text-slate-500 dark:text-slate-400"><MathText>{'Đường liền: $GZ = KN - KG_{hc}\\sin\\varphi - |TCG|\\cos\\varphi$, với TCG ='}</MathText> <Num value={ops.tcg} digits={3} unit="m" /><MathText>. Đường đứt: tiếp tuyến tại gốc, độ dốc bằng GM₀.</MathText> {Number.isFinite(zeroAngle) ? <MathText>{`Góc GZ triệt tiêu ≈ ${formatNumber(zeroAngle, 0)}°.`}</MathText> : curve.gz(maxPoint) > 0 ? <MathText>{'GZ còn dương đến hết 80°.'}</MathText> : <MathText>{'GZ không dương ở mọi góc.'}</MathText>}</p>
      </section>
      <section className={`flex flex-col rounded-lg border border-slate-200 dark:border-white/10 ${stacked ? 'p-2' : 'p-3'}`}>
        <SectionTitle>Tiêu chuẩn ổn định nguyên vẹn IMO (IS Code 2008)</SectionTitle>
        <ul className={`flex flex-1 flex-col text-[13.2px] ${stacked ? '[&>li]:min-h-[27px]' : '[&>li]:min-h-8'}`}>
          {[...dossier.criteria, ...dossier.gzCriteria].map((c) => <li key={c.id} className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 dark:border-white/10"><span><MathText>{c.label}</MathText></span><span className="flex shrink-0 items-center gap-2 tabular-nums"><b><Num value={c.value} digits={3} /></b><span className="w-[86px]"><MathText>≥</MathText> <Num value={c.required} digits={3} unit={c.unit} /></span><PassBadge pass={c.pass} /></span></li>)}
        </ul>
      </section>
    </div></div>
  );
}
