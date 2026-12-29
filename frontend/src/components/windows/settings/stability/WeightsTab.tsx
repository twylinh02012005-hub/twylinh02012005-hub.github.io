import { useUi } from '../../../../hooks/useUi';
import { LIGHTSHIP } from '../../../../services/loadingStability';
import type { OpsResult } from '../../../../types/ship';
import { FormulaStep } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { tn } from '../../../math/tex';
import { td, th } from './tableStyles';

const t = String.raw;

/** Bảng trọng lượng và trọng tâm. */
export function WeightsTab({ ops }: { ops: OpsResult }) {
  const [showTanks, setShowTanks] = useUi('calcTanksOpen');
  const [showWeights, setShowWeights] = useUi('calcWeightsOpen');
  const [showFormulas, setShowFormulas] = useUi('calcFormulasOpen');
  const sumW = ops.displacement;
  const sumWz = ops.items.reduce((s, i) => s + i.weight * i.vcg, 0);
  const sumWx = ops.items.reduce((s, i) => s + i.weight * i.lcgFromAP, 0);
  const sumWy = ops.items.reduce((s, i) => s + i.weight * i.tcg, 0);

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Toạ độ: $z$ (VCG) đo từ đường cơ bản (ky), $x$ (LCG) đo từ đường vuông góc lái AP, $y$ (TCG) dương về mạn phải. Hàng
        được gộp theo bay và vùng (hầm/boong); mỗi container 40′ có trọng tâm tại giữa khối.</MathText>
      </p>
      <button type="button" className="text-left text-xs font-semibold text-slate-700 dark:text-slate-200" onClick={() => setShowWeights(!showWeights)}>{showWeights ? '▾' : '▸'} Bảng trọng lượng và trọng tâm</button>
      {showWeights && <div className="max-h-[320px] overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10">
        <table className="w-full border-collapse text-[11px]">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Hạng mục</th>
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
            {ops.items.map((item) => (
              <tr key={item.id} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                <td className="px-1.5 py-0.5">
                  <MathText>{item.label}</MathText>
                  {item.count ? <span className="text-slate-400"> ({item.count})</span> : null}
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
              <td className={td}><Num value={sumW} digits={1} fixed /></td>
              <td className={td}><Num value={ops.lcgFromAP} digits={3} fixed /></td>
              <td className={td}><Num value={ops.kg} digits={3} fixed /></td>
              <td className={td}><Num value={ops.tcg} digits={3} fixed /></td>
              <td className={td}><Num value={sumWx} digits={0} fixed /></td>
              <td className={td}><Num value={sumWz} digits={0} fixed /></td>
              <td className={td}><Num value={sumWy} digits={0} fixed /></td>
            </tr>
          </tfoot>
        </table>
      </div>}

      <button type="button" className="text-left text-xs font-semibold text-slate-700 dark:text-slate-200" onClick={() => setShowFormulas(!showFormulas)}>{showFormulas ? '▾' : '▸'} Công thức và số liệu tính toán</button>
      {showFormulas && <div className="grid gap-2 sm:grid-cols-2">
        <FormulaStep
          index="1.1"
          title="Lượng chiếm nước"
          formula={t`\Delta = \sum w_i = W_{LS} + W_{C} + W_{B} + W_{H}`}
          note="W_LS tàu không, W_C nhiên liệu–dầu–nước ngọt, W_B nước dằn, W_H hàng container."
          substitution={t`\Delta = ${tn(LIGHTSHIP.weight, 0)} + ${tn(ops.consumablesWeight, 1)} + ${tn(ops.ballastWeight, 1)} + ${tn(ops.cargoWeight, 1)} = \mathbf{${tn(sumW, 1)}\,\mathrm{t}}`}
        />
        <FormulaStep
          index="1.2"
          title="Chiều cao trọng tâm KG"
          formula={t`KG = \dfrac{\sum w_i\,z_i}{\Delta}`}
          substitution={t`KG = \dfrac{${tn(sumWz, 0)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.kg, 3)}\,\mathrm{m}}`}
        />
        <FormulaStep
          index="1.3"
          title="Trọng tâm dọc LCG (từ AP)"
          formula={t`LCG = \dfrac{\sum w_i\,x_i}{\Delta}`}
          substitution={t`LCG = \dfrac{${tn(sumWx, 0)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.lcgFromAP, 3)}\,\mathrm{m}}`}
        />
        <FormulaStep
          index="1.4"
          title="Trọng tâm ngang TCG"
          formula={t`TCG = \dfrac{\sum w_i\,y_i}{\Delta}`}
          substitution={t`TCG = \dfrac{${tn(sumWy, 1)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.tcg, 4)}\,\mathrm{m}}`}
        />
      </div>}

      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <button
          type="button"
          className="text-xs font-semibold text-slate-700 dark:text-slate-200"
          onClick={() => setShowTanks(!showTanks)}
          aria-expanded={showTanks}
        >
          {showTanks ? '▾' : '▸'} Bảng két: mức đầy, trọng tâm, mômen mặt thoáng ({ops.tanks.filter((x) => x.slack).length} két lưng chừng)
        </button>
        {showTanks && (
          <table className="mt-2 w-full border-collapse text-[11px]">
            <thead className="bg-slate-100 dark:bg-slate-800">
              <tr>
                <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Két</th>
                <th className={th}>Đầy %</th>
                <th className={th}><MathText>$w$ (t)</MathText></th>
                <th className={th}><MathText>z (m)</MathText></th>
                <th className={th}><MathText>x (m)</MathText></th>
                <th className={th}><MathText>i (m⁴)</MathText></th>
                <th className={th}><MathText>FSM (t·m)</MathText></th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {ops.tanks.map((tank) => (
                <tr key={tank.id} className={tank.slack ? 'bg-amber-500/[0.07]' : 'odd:bg-slate-50 dark:odd:bg-white/[0.02]'}>
                  <td className="px-1.5 py-0.5">{tank.name}</td>
                  <td className={td}><Num value={tank.fill * 100} digits={0} fixed /></td>
                  <td className={td}><Num value={tank.weight} digits={1} fixed /></td>
                  <td className={td}><Num value={tank.vcg} fixed /></td>
                  <td className={td}><Num value={tank.lcgFromAP} digits={1} fixed /></td>
                  <td className={td}>{tank.slack ? <Num value={tank.inertia} digits={0} fixed /> : '—'}</td>
                  <td className={td}>{tank.slack ? <Num value={tank.fsm} digits={0} fixed /> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
          <MathText>Nước dằn bơm theo nhóm từ lái lên mũi (két lái → két đáy 4 → két mạn 4 → … → két mũi), mỗi lúc chỉ một nhóm
          lưng chừng. Két coi là lưng chừng khi 2 % &lt; mức đầy &lt; 98 %. Trọng tâm chất lỏng</MathText> <MathText>{'$z = z_{\\text{đáy}} + \\tfrac{1}{2}h_{\\text{lỏng}}$'}</MathText>.
        </p>
      </section>
    </div>
  );
}
