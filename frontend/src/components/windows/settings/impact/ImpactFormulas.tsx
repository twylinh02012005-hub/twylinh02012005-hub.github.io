import { approximateImpact, whenUpright } from '../../../../services/impactEstimate';
import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import { FEEDER_BEAM } from '../../../../services/shipConstants';
import type { ImpactResult } from '../../../../types/ship';
import { formatNumber } from '../../../../utils/math';
import { FormulaStep, SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { tn } from '../../../math/tex';

const t = String.raw;

/** Tám công thức cho "vật nhỏ", thay số và so với kết quả tính lại từ thủy tĩnh. */
export function ImpactFormulas({ impact }: { impact: ImpactResult }) {
  const { before, base, after: a, loaded, discharged, shifted } = impact;
  const ap = approximateImpact(impact);
  const small = Math.abs(ap.dW) + ap.ws <= 0.1 * base.displacement;

  return (
    <section className="space-y-2">
      <SectionTitle>
        Giải thích bằng công thức (lấy trạng thái trước làm cơ sở)
      </SectionTitle>
      {base !== before && (
        <p className="text-[11px] text-slate-600 dark:text-slate-300">
          <MathText>{`Két và nước đã đổi cùng lúc với hàng. Các công thức dưới đây tính từ trạng thái trước với két và nước mới (Δ = ${formatNumber(base.displacement, 1)} t, KG = ${formatNumber(base.kg, 3)} m) để chỉ thấy ảnh hưởng của hàng.`}</MathText>
        </p>
      )}
      {!small && (
        <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
          <MathText>Khối lượng thay đổi lớn (&gt; 10 % Δ): các công thức “vật nhỏ” chỉ cho xu hướng; dùng cột “Sau” (tính lại từ thủy
          tĩnh) làm kết quả chính thức.</MathText>
        </p>
      )}
      <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Ký hiệu: w_L — hàng xếp thêm, w_D — hàng dỡ, w_S — hàng di chuyển (Δz, Δx, Δy là độ dời trọng tâm); $z$, $x$, $y$ là toạ
        độ trọng tâm nhóm hàng (từ ky, từ AP, + mạn phải). LCF =</MathText> <Num value={ap.lcf} unit="m" /> <MathText>từ AP: vật đặt sau LCF ($x &lt; LCF$) làm tàu chúi lái thêm. Giá trị “chính xác” là kết quả tính lại từ thủy tĩnh.</MathText>
      </p>
      <div className="grid grid-cols-1 gap-2">
        <FormulaStep
          index="a"
          title="Lượng chiếm nước mới"
          formula={t`\Delta_1 = \Delta + \sum w_L - \sum w_D`}
          substitution={t`\Delta_1 = ${tn(base.displacement, 1)} + ${tn(ap.wl, 1)} - ${tn(ap.wd, 1)} = \mathbf{${tn(ap.disp, 1)}\,\mathrm{t}}`}
        />
        <FormulaStep
          index="b"
          title="Thay đổi mớn trung bình (chìm/nổi song song)"
          formula={t`\delta T = \dfrac{\sum w_L - \sum w_D}{100\cdot TPC}`}
          substitution={t`\delta T = \dfrac{${tn(ap.dW, 1)}}{100\times ${tn(base.tpc, 2)}} = ${tn(ap.sink, 4)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftMid - base.draftMid, 4)}\,\mathrm{m})`}
        />
        <FormulaStep
          index="c"
          title="Chiều cao trọng tâm mới (định lý mômen)"
          formula={t`KG_1 = \dfrac{\Delta\,KG + \sum w_L z - \sum w_D z + \sum w_S\,\Delta z}{\Delta_1}`}
          substitution={t`KG_1 = \dfrac{${tn(base.displacement, 1)}\times ${tn(base.kg, 3)} + ${tn(ap.wl, 1)}\times ${tn(loaded.vcg, 2)} - ${tn(ap.wd, 1)}\times ${tn(discharged.vcg, 2)} + ${tn(ap.ws, 1)}\times(${tn(shifted.dz, 2)})}{${tn(ap.disp, 1)}} = \mathbf{${tn(ap.kg, 3)}\,\mathrm{m}}`}
          note={shifted.count > 0 ? `Di chuyển thuần (Δ không đổi): $GG_1 = w\\,\\Delta z/\\Delta$ = ${formatNumber((ap.ws * shifted.dz) / base.displacement, 4)} m.` : 'Xếp cao hơn KG → KG tăng; dỡ hàng nằm trên KG → KG giảm.'}
        />
        <FormulaStep
          index="d"
          title="Chiều cao thế vững mới"
          formula={t`GM_{0,1} = KM_1 - KG_1 - FSC_1`}
          substitution={t`GM_{0,1} = ${tn(a.kmt, 3)} - ${tn(ap.kg, 3)} - ${tn(a.fsc, 3)} = \mathbf{${tn(ap.gm, 3)}\,\mathrm{m}}\quad(\delta GM_0 = ${tn(ap.gm - base.gm, 3)})`}
          note="KM₁ đọc từ bảng thủy tĩnh tại mớn mới — mớn thay đổi làm KB và BM thay đổi theo."
          tone={ap.gm >= 0.15 ? 'default' : 'bad'}
        />
        <FormulaStep
          index="e"
          title="Thay đổi chúi (mômen quanh LCF)"
          formula={t`\delta t = \dfrac{\sum w_L(LCF - x) - \sum w_D(LCF - x) - \sum w_S\,\Delta x}{100\cdot MCTC}`}
          substitution={[
            t`\delta t = \dfrac{${tn(ap.trimMoment, 0)}}{100\times ${tn(base.mctc, 1)}} = ${tn(ap.dTrim, 4)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.trimByStern - base.trimByStern, 4)}\,\mathrm{m})`,
          ]}
        />
        <FormulaStep
          index="f"
          title="Mớn lái, mớn mũi mới"
          formula={t`T_{A1} = T_A + \delta T + \delta t\,\dfrac{LCF}{L},\qquad T_{F1} = T_F + \delta T - \delta t\,\dfrac{L - LCF}{L}`}
          substitution={[
            t`T_{A1} = ${tn(base.draftStern, 3)} + (${tn(ap.dTA, 4)}) = ${tn(base.draftStern + ap.dTA, 3)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftStern, 3)})`,
            t`T_{F1} = ${tn(base.draftBow, 3)} + (${tn(ap.dTF, 4)}) = ${tn(base.draftBow + ap.dTF, 3)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftBow, 3)})`,
          ]}
        />
        <FormulaStep
          index="g"
          title="Góc nghiêng mới"
          formula={t`\tan\varphi_1 = \dfrac{\Delta\,TCG + \sum w_L y - \sum w_D y + \sum w_S\,\Delta y}{\Delta_1\cdot GM_{0,1}}`}
          substitution={isUnstable(a.gm) || isUnstable(ap.gm) ? t`GM_{0,1} \le 0 \Rightarrow \text{${UNSTABLE_LABEL}}` : t`TCG_1 = ${tn(ap.tcg, 4)}\,\mathrm{m}\Rightarrow \varphi_1 = \arctan\dfrac{${tn(ap.tcg, 4)}}{${tn(ap.gm, 3)}} = \mathbf{${tn(ap.heel, 2)}^\circ}\quad(\text{chính xác } ${tn(a.heelDeg, 2)}^\circ)`}
        />
        <FormulaStep
          index="h"
          title="Chu kỳ lắc mới"
          formula={t`T_{\varphi 1} = \dfrac{2\,C_1\,B}{\sqrt{GM_{0,1}}}`}
          substitution={isUnstable(a.gm) ? t`GM_{0,1} \le 0 \Rightarrow \text{không xác định}` : t`T_{\varphi 1} = \dfrac{2\times ${tn(a.rollC, 4)}\times ${tn(FEEDER_BEAM, 0)}}{\sqrt{${tn(a.gm, 3)}}} = \mathbf{${tn(a.rollPeriod, 2)}\,\mathrm{s}}\quad(T_{\varphi 0} = ${tn(whenUpright(base, base.rollPeriod), 2)}\,\mathrm{s})`}
        />
      </div>
      <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Quy luật: xếp hàng cao hơn G hoặc dỡ hàng thấp hơn G làm G nâng lên, GM₀ giảm, tàu lắc chậm hơn; xếp phía sau LCF làm
        tàu chúi lái; đặt lệch về một mạn sinh góc nghiêng tỉ lệ nghịch với GM₀.</MathText>
      </p>
    </section>
  );
}
