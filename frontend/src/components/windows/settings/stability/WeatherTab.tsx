import { useCalmDossier } from '../../../../hooks/useCalmStowage';
import type { GzCurve } from '../../../../services/gzCurve';
import { GzChart } from '../../../charts/GzChart';
import { PassBadge, SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';

/** Tiêu chuẩn thời tiết QCVN 21. */
export function WeatherTab({ curve, stacked }: { curve: GzCurve; stacked?: boolean }) {
  const w = useCalmDossier().weather!;
  if (!w) return null;
  const start = (Number.isFinite(w.phi0) ? w.phi0 : 0) - w.phi1;

  return (
    <div className="@container"><div className={`grid max-w-[1280px] gap-3 ${stacked ? '' : '@min-[760px]:grid-cols-[minmax(0,1fr)_444px]'}`}>
      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Đồ thị tiêu chuẩn thời tiết</h3>
        <GzChart ariaLabel="Tiêu chuẩn thời tiết: đường GZ và cánh tay đòn gió" xMin={Math.floor((start - 5) / 5) * 5} xMax={Math.min(80, Math.max(60, Math.ceil((w.phi2 + 5) / 5) * 5))}
          lines={[{ label: 'GZ(φ)', color: '#0e7490', fn: curve.gz }, { label: 'lw1', color: '#b45309', dashed: true, fn: () => w.lw1 }, { label: 'lw2 = 1,5·lw1', color: '#7c3aed', fn: () => w.lw2 }]}
          areas={Number.isFinite(w.phiC1) ? [{ label: '$a$', color: '#b45309', from: start, to: w.phiC1, upper: () => w.lw2, lower: curve.gz }, { label: '$b$', color: '#0e7490', from: w.phiC1, to: w.phi2, upper: curve.gz, lower: () => w.lw2 }] : []}
          verticals={[
            ...(Number.isFinite(w.phi0) ? [{ angle: start, label: 'φ₀ − φ₁' }, { angle: w.phi0, label: 'φ₀' }] : []),
            { angle: w.phiF, label: 'φf' },
            ...(Number.isFinite(w.phiC2) ? [{ angle: w.phiC2, label: 'φc' }] : []),
          ]} ratio={stacked ? 0.3 : 0.375} />
        <p className="mt-1 text-[13.2px] text-slate-600 dark:text-slate-300"><MathText>Đồ thị thời tiết dùng GZ hiện tại, lw1, lw2 và diện tích $a$, $b$; kết quả tự tính lại khi thay đổi container, nước dằn hoặc mớn nước.</MathText></p>
      </section>
      <section className={`flex flex-col rounded-lg border border-slate-200 dark:border-white/10 ${stacked ? 'p-2' : 'p-3'}`}>
        <SectionTitle>Tiêu chuẩn thời tiết QCVN 21</SectionTitle>
        <ul className={`flex flex-1 flex-col text-[13.2px] ${stacked ? '[&>li]:min-h-[27px]' : '[&>li]:min-h-8'}`}>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span>Trạng thái</span><PassBadge pass={w.pass} /></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Hệ số $k$ giảm lắc</MathText></span><b><Num value={w.k} digits={3} fixed /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>φ₀ / giới hạn</MathText></span><b><Num value={w.phi0} digits={1} unit="°" fixed /> / <Num value={w.phi0Limit} digits={1} unit="°" fixed /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Diện tích $a$</MathText></span><b><Num value={w.areaA} digits={3} unit="m·rad" fixed /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Diện tích $b$</MathText></span><b><Num value={w.areaB} digits={3} unit="m·rad" fixed /></b></li>
          <li className="flex flex-1 items-center border-t border-slate-200 px-1 text-slate-500 dark:border-white/10 dark:text-slate-400"><MathText>Yêu cầu: b ≥ a và φ₀ không vượt giới hạn.</MathText></li>
        </ul>
      </section>
    </div></div>
  );
}
