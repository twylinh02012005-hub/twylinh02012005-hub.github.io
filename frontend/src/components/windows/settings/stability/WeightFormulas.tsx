import { LIGHTSHIP } from '../../../../services/loadingStability';
import { sumMoments } from '../../../../services/momentTable';
import type { OpsResult } from '../../../../types/ship';
import { FormulaStep } from '../../../math/FormulaStep';
import { tn } from '../../../math/tex';

const t = String.raw;

/** Công thức Δ, KG, LCG, TCG thay số theo bảng trọng lượng. */
export function WeightFormulas({ ops }: { ops: OpsResult }) {
  const sum = sumMoments(ops.items);
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <FormulaStep
        index="1.1"
        title="Lượng chiếm nước"
        formula={t`\Delta = \sum w_i = W_{LS} + W_{C} + W_{B} + W_{H}`}
        note="W_LS tàu không, W_C nhiên liệu–dầu–nước ngọt, W_B nước dằn, W_H hàng container."
        substitution={t`\Delta = ${tn(LIGHTSHIP.weight, 0)} + ${tn(ops.consumablesWeight, 1)} + ${tn(ops.ballastWeight, 1)} + ${tn(ops.cargoWeight, 1)} = \mathbf{${tn(sum.w, 1)}\,\mathrm{t}}`}
      />
      <FormulaStep
        index="1.2"
        title="Chiều cao trọng tâm KG"
        formula={t`KG = \dfrac{\sum w_i\,z_i}{\Delta}`}
        substitution={t`KG = \dfrac{${tn(sum.z, 0)}}{${tn(sum.w, 1)}} = \mathbf{${tn(ops.kg, 3)}\,\mathrm{m}}`}
      />
      <FormulaStep
        index="1.3"
        title="Trọng tâm dọc LCG (từ AP)"
        formula={t`LCG = \dfrac{\sum w_i\,x_i}{\Delta}`}
        substitution={t`LCG = \dfrac{${tn(sum.x, 0)}}{${tn(sum.w, 1)}} = \mathbf{${tn(ops.lcgFromAP, 3)}\,\mathrm{m}}`}
      />
      <FormulaStep
        index="1.4"
        title="Trọng tâm ngang TCG"
        formula={t`TCG = \dfrac{\sum w_i\,y_i}{\Delta}`}
        substitution={t`TCG = \dfrac{${tn(sum.y, 1)}}{${tn(sum.w, 1)}} = \mathbf{${tn(ops.tcg, 4)}\,\mathrm{m}}`}
      />
    </div>
  );
}
