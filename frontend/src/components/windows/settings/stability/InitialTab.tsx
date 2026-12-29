import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import { FEEDER_BEAM as B, FEEDER_LPP as L } from '../../../../services/shipConstants';
import type { OpsResult } from '../../../../types/ship';
import { FormulaStep } from '../../../math/FormulaStep';
import { tn } from '../../../math/tex';

const t = String.raw;

/** Ổn định ban đầu, mặt thoáng, góc nghiêng và chu kỳ lắc. */
export function InitialTab({ ops }: { ops: OpsResult }) {
  const slack = ops.tanks.filter((x) => x.slack);
  return (
    <div className="space-y-2">
      <FormulaStep
        index="3.1"
        title="Chiều cao tâm nghiêng ngang KM"
        formula={t`KM = KB + BM_T,\qquad BM_T = \dfrac{I_T}{\nabla}`}
        substitution={t`KM = ${tn(ops.kb, 3)} + ${tn(ops.bmt, 3)} = \mathbf{${tn(ops.kmt, 3)}\,\mathrm{m}}`}
      />
      <FormulaStep
        index="3.2"
        title="Chiều cao thế vững chưa hiệu chỉnh"
        formula={t`GM = KM - KG`}
        substitution={t`GM = ${tn(ops.kmt, 3)} - ${tn(ops.kg, 3)} = ${tn(ops.gmSolid, 3)}\,\mathrm{m}`}
      />
      <FormulaStep
        index="3.3"
        title="Hiệu chỉnh mặt thoáng chất lỏng (FSC)"
        formula={t`FSC = GG_0 = \dfrac{\sum \rho_l\, i_x}{\Delta},\qquad i_x = \dfrac{l\,b^3}{12\,n^2}`}
        substitution={[
          slack.length > 0
            ? t`\sum\rho_l i_x = ${slack
                .slice(0, 4)
                .map((x) => tn(x.fsm, 0))
                .join(' + ')}${slack.length > 4 ? t` + \dots` : ''} = ${tn(ops.fsm, 0)}\,\mathrm{t\cdot m}`
            : t`\sum\rho_l i_x = 0`,
          t`FSC = \dfrac{${tn(ops.fsm, 0)}}{${tn(ops.displacement, 1)}} = \mathbf{${tn(ops.fsc, 3)}\,\mathrm{m}}`,
        ]}
        note="l, b: chiều dài và chiều rộng mặt thoáng; n: số ngăn chia bởi vách dọc (sống đáy giữa n = 2). Mặt thoáng làm trọng tâm 'ảo' nâng lên G₀."
      />
      <FormulaStep
        index="3.4"
        title="Chiều cao thế vững ban đầu đã hiệu chỉnh GM₀"
        formula={t`GM_0 = KM - (KG + FSC) = GM - FSC \;\ge\; 0{,}15\,\mathrm{m}`}
        substitution={t`GM_0 = ${tn(ops.gmSolid, 3)} - ${tn(ops.fsc, 3)} = \mathbf{${tn(ops.gm, 3)}\,\mathrm{m}}`}
        tone={ops.gm >= 0.15 ? 'good' : 'bad'}
      />
      <FormulaStep
        index="3.5"
        title="Góc nghiêng tĩnh do lệch trọng tâm ngang"
        formula={t`\tan\varphi = \dfrac{TCG}{GM_0}`}
        substitution={isUnstable(ops.gm) ? t`GM_0 = ${tn(ops.gm, 3)}\,\mathrm{m} \le 0 \Rightarrow \text{${UNSTABLE_LABEL}}` : t`\tan\varphi = \dfrac{${tn(ops.tcg, 4)}}{${tn(ops.gm, 3)}} = ${tn(ops.tanHeel, 5)}\Rightarrow \varphi = \mathbf{${tn(ops.heelDeg, 2)}^\circ}`}
        note={isUnstable(ops.gm) ? 'Không dùng được công thức góc nhỏ khi GM ≤ 0.' : Math.abs(ops.heelDeg) < 0.005 ? 'Trọng tâm gần như nằm trên mặt phẳng giữa tàu nên tàu thẳng.' : `Nghiêng về ${ops.heelDeg >= 0 ? 'mạn phải' : 'mạn trái'} (TCG ${ops.tcg >= 0 ? 'dương' : 'âm'}).`}
        tone={isUnstable(ops.gm) || Math.abs(ops.heelDeg) > 3 ? 'bad' : 'default'}
      />
      <FormulaStep
        index="3.6"
        title="Chu kỳ lắc ngang (QCVN 21, Phần 10, 2.1.5)"
        formula={t`T_\varphi = \dfrac{2\,C\,B}{\sqrt{GM_0}},\qquad C = 0{,}373 + 0{,}023\,\dfrac{B}{d} - 0{,}043\,\dfrac{L_{WL}}{100}`}
        substitution={[
          t`C = 0{,}373 + 0{,}023\times\dfrac{${tn(B, 0)}}{${tn(ops.draftMid, 3)}} - 0{,}043\times\dfrac{${tn(L, 0)}}{100} = ${tn(ops.rollC, 4)}`,
          isUnstable(ops.gm) ? t`GM_0 \le 0 \Rightarrow T_\varphi\ \text{không xác định}` : t`T_\varphi = \dfrac{2\times ${tn(ops.rollC, 4)}\times ${tn(B, 0)}}{\sqrt{${tn(ops.gm, 3)}}} = \mathbf{${tn(ops.rollPeriod, 2)}\,\mathrm{s}}`,
        ]}
        note="$L_{WL}$ lấy bằng $L_{PP}$. Tương đương công thức lý thuyết $T = 2\pi k/\sqrt{g\,GM}$ với bán kính quán tính $k \approx C B\sqrt{g}/\pi$. GM lớn → tàu 'cứng', lắc nhanh, gia tốc lớn lên hàng trên boong; GM nhỏ → lắc chậm, êm nhưng dự trữ ổn định ít."
      />
    </div>
  );
}
