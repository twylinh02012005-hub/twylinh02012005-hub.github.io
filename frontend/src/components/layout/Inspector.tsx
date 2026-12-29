import { useAppSelector } from '../../app/hooks';
import { selectHydro } from '../../features/hydro/hydroSlice';
import { selectSettings } from '../../features/settings/settingsSlice';
import { useStability, type StabilityStatus } from '../../hooks/useStability';
import { formatNumber } from '../../utils/math';
import { FormulaCard, type FormulaTone } from '../math/FormulaCard';
import { Katex } from '../math/Katex';
import { MathText } from '../math/MathText';

const statusMeta: Record<StabilityStatus, { label: string; className: string; tone: FormulaTone }> = {
  unknown: {
    label: 'Chờ dữ liệu',
    className: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    tone: 'default',
  },
  positive: {
    label: 'GM dương',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    tone: 'good',
  },
  marginal: {
    label: 'GM nhỏ',
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tone: 'warn',
  },
  negative: {
    label: 'GM âm',
    className: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    tone: 'bad',
  },
};

export function Inspector() {
  const hydro = useAppSelector(selectHydro);
  const settings = useAppSelector(selectSettings);
  const stability = useStability(hydro.result);
  const result = hydro.result;
  const meta = statusMeta[stability.status];

  return (
    <aside className="col-start-3 row-start-2 hidden min-h-0 flex-col border-l border-slate-200 bg-slate-50/70 lg:flex dark:border-white/10 dark:bg-slate-950/40">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3 dark:border-white/10">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Thuỷ tĩnh</h2>
          <p className="text-[12px] text-slate-600 dark:text-slate-300">
            Tích phân theo lát cắt
          </p>
        </div>
        <span className={`rounded-full px-2 py-1 text-[11.5px] font-semibold ${meta.className}`}>
          <MathText>{meta.label}</MathText>
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {result ? (
          <>
            <FormulaCard
              title="Thể tích chiếm nước"
              tex="\nabla = \int_0^T A(z)\,dz"
              value={formatNumber(result.volume, 0)}
              unit="m³"
            />
            <FormulaCard
              title="Lượng chiếm nước"
              tex="\delta = \rho\,\nabla"
              value={formatNumber(result.displacement, 0)}
              unit="t"
              hint="ρ = 1,025 t/m³"
            />
            <FormulaCard
              title="Mặt đường nước"
              tex="A_w"
              value={formatNumber(result.waterplaneArea, 0)}
              unit="m²"
            />
            <FormulaCard
              title="Tâm nổi"
              tex="KB"
              value={formatNumber(result.kb, 2)}
              unit="m"
            />
            <FormulaCard
              title="Bán kính ổn định ngang"
              tex="BM_T = \dfrac{I_T}{\nabla}"
              value={formatNumber(result.bmt, 2)}
              unit="m"
            />
            <FormulaCard
              title="Chiều cao tâm nghiêng"
              tex="GM = KB + BM_T - KG"
              value={formatNumber(result.gm, 2)}
              unit="m"
              tone={meta.tone}
              hint={`KG = ${formatNumber(settings.kg, 1)} m`}
            />
            <FormulaCard
              title="Hoành độ tâm nổi"
              tex="LCB"
              value={formatNumber(result.lcb, 2)}
              unit="m"
              hint="so với mặt phẳng giữa"
            />
            <FormulaCard
              title="TPC"
              tex="\dfrac{\rho\,A_w}{100}"
              value={formatNumber(result.tpc, 2)}
              unit="t/cm"
            />
            <FormulaCard
              title="Bán kính ổn định dọc"
              tex="BM_L = \dfrac{I_L}{\nabla}"
              value={formatNumber(result.bml, 0)}
              unit="m"
            />
            <FormulaCard
              title="GZ xấp xỉ tại 10°"
              tex="GZ \approx \left(GM + \tfrac{1}{2}BM\tan^2\varphi\right)\sin\varphi"
              value={formatNumber(stability.gz10 ?? 0, 3)}
              unit="m"
              hint="lý thuyết thành đứng"
            />
          </>
        ) : (
          <div className="grid h-full place-items-center px-6 text-center text-xs text-slate-600 dark:text-slate-300">
            Chưa có kết quả. Hạ mớn nước xuống dưới boong để bắt đầu tích phân.
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 p-3 dark:border-white/10">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <div className="flex items-center gap-2">
            <Katex tex="GM_T > 0 \;\Rightarrow" className="text-xs" />
            <span className="text-xs text-slate-600 dark:text-slate-300">ổn định</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
