import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { currentHydrostaticRow } from '../../../services/hydrostaticTable';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from '../../../services/shipConstants';
import { Katex } from '../../math/Katex';
import { HydroRowsTable } from './HydroRowsTable';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function HydroTableWindow() {
  const { rows, ops } = useCalmDossier();
  if (!ops || rows.length === 0) return <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có dữ liệu thủy tĩnh.</p>;

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Lpp</MathText> <Num value={FEEDER_LPP} digits={0} unit="m" fixed /> · <MathText>$B$</MathText> <Num value={FEEDER_BEAM} digits={0} unit="m" fixed /> · <MathText>$D$</MathText> <Num value={FEEDER_DEPTH} digits={0} unit="m" fixed /> · mớn thiết kế{' '}
        <Num value={FEEDER_DESIGN_DRAFT} unit="m" fixed /> <MathText>· ρ</MathText> <Num value={ops.density} digits={3} unit="t/m³" fixed /> <MathText>· KG hiệu chỉnh</MathText> <Num value={ops.kgCorr} unit="m" fixed /><MathText>.
        Dòng tô xanh là trạng thái tải hiện tại, $T$ là mớn tại LCF. LCB và LCF tính từ giữa tàu (Lpp/2), dương về mũi.</MathText>
      </p>
      <HydroRowsTable rows={rows} current={currentHydrostaticRow(ops)} maxHeight="max-h-[430px]" />
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="KM_T = KB + BM_T,\quad BM_T = \dfrac{I_T}{\nabla}" className="text-xs" />
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="MTC = \dfrac{\Delta \cdot GM_L}{100 \cdot L_{pp}}" className="text-xs" />
        </div>
      </div>
    </div>
  );
}
