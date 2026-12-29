import { FEEDER_BEAM as B, FEEDER_DEPTH, FEEDER_LPP as L } from '../../../../services/shipConstants';
import type { OpsResult } from '../../../../types/ship';
import { FormulaStep } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { tn } from '../../../math/tex';

const t = String.raw;

/** Mớn nước và độ chúi. */
export function DraftTab({ ops }: { ops: OpsResult }) {
  const trimWord = Math.abs(ops.trimByStern) < 0.05 ? 'cân bằng' : ops.trimByStern > 0 ? 'chúi lái' : 'chúi mũi';
  return (
    <div className="space-y-2">
      <FormulaStep
        index="2.1"
        title="Thể tích chiếm nước"
        formula={t`\nabla = \dfrac{\Delta}{\rho}`}
        substitution={t`\nabla = \dfrac{${tn(ops.displacement, 1)}}{${tn(ops.density, 3)}} = \mathbf{${tn(ops.volume, 1)}\,\mathrm{m^3}}`}
      />
      <FormulaStep
        index="2.2"
        title="Mớn nước trung bình (tại LCF) và các yếu tố thủy tĩnh"
        formula={t`\nabla(T) = \int_0^{T} A_{WP}(z)\,dz = \nabla \;\Rightarrow\; T_M`}
        substitution={[
          t`T_M = \mathbf{${tn(ops.draftMid, 3)}\,\mathrm{m}}`,
          t`KB = ${tn(ops.kb, 3)},\; BM_T = ${tn(ops.bmt, 3)},\; BM_L = ${tn(ops.bml, 1)},\; LCB = ${tn(ops.lcbFromAP, 2)},\; LCF = ${tn(ops.lcfFromAP, 2)}\ \text{m}`,
          t`A_{WP} = ${tn(ops.waterplaneArea, 0)}\,\mathrm{m^2},\quad TPC = \dfrac{A_{WP}\,\rho}{100} = ${tn(ops.tpc, 2)}\,\mathrm{t/cm},\quad C_B = \dfrac{\nabla}{L\,B\,T} = ${tn(ops.cb, 3)}`,
        ]}
        note="T_M giải bằng phương pháp chia đôi trên đường cong thể tích ∇(T) dựng từ đám mây điểm vỏ."
      />
      <FormulaStep
        index="2.3"
        title="GM dọc và mômen chúi 1 cm (MCTC)"
        formula={t`GM_L = KB + BM_L - KG_f,\qquad MCTC = \dfrac{\Delta\cdot GM_L}{100\,L}`}
        substitution={[
          t`GM_L = ${tn(ops.kb, 3)} + ${tn(ops.bml, 2)} - ${tn(ops.kgCorr, 3)} = ${tn(ops.gml, 2)}\,\mathrm{m}`,
          t`MCTC = \dfrac{${tn(ops.displacement, 1)}\times ${tn(ops.gml, 2)}}{100\times ${tn(L, 0)}} = \mathbf{${tn(ops.mctc, 1)}\,\mathrm{t\cdot m/cm}}`,
        ]}
      />
      <FormulaStep
        index="2.4"
        title="Độ chúi (dương = chúi lái)"
        formula={t`t = T_A - T_F = \dfrac{\Delta\,(LCB - LCG)}{100\cdot MCTC}`}
        substitution={t`t = \dfrac{${tn(ops.displacement, 1)}\times(${tn(ops.lcbFromAP, 3)} - ${tn(ops.lcgFromAP, 3)})}{100\times ${tn(ops.mctc, 1)}} = \mathbf{${tn(ops.trimByStern, 3)}\,\mathrm{m}}`}
        note={`Kết quả: tàu ${trimWord}.`}
        tone={Math.abs(ops.trimByStern) > 0.015 * L ? 'bad' : 'default'}
      />
      <FormulaStep
        index="2.5"
        title="Mớn lái và mớn mũi (tàu chúi quanh LCF)"
        formula={t`T_A = T_M + t\,\dfrac{LCF}{L},\qquad T_F = T_M - t\,\dfrac{L - LCF}{L}`}
        substitution={[
          t`T_A = ${tn(ops.draftMid, 3)} + ${tn(ops.trimByStern, 3)}\times\dfrac{${tn(ops.lcfFromAP, 2)}}{${tn(L, 0)}} = \mathbf{${tn(ops.draftStern, 3)}\,\mathrm{m}}`,
          t`T_F = ${tn(ops.draftMid, 3)} - ${tn(ops.trimByStern, 3)}\times\dfrac{${tn(L - ops.lcfFromAP, 2)}}{${tn(L, 0)}} = \mathbf{${tn(ops.draftBow, 3)}\,\mathrm{m}}`,
        ]}
      />
      <FormulaStep
        index="2.6"
        title="Mạn khô và góc ngập mép boong"
        formula={t`f = D - T_M,\qquad \varphi_d = \arctan\dfrac{2f}{B}`}
        substitution={t`f = ${tn(FEEDER_DEPTH, 1)} - ${tn(ops.draftMid, 3)} = ${tn(ops.freeboard, 3)}\,\mathrm{m},\quad \varphi_d = \arctan\dfrac{2\times ${tn(ops.freeboard, 3)}}{${tn(B, 0)}} = \mathbf{${tn(ops.deckEdgeAngle, 1)}^\circ}`}
      />
      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
        <MathText>Độ chúi được coi là nhỏ khi |t| ≤ 1,5 % L =</MathText> <Num value={0.015 * L} digits={1} unit="m" /><MathText>; khi đó mớn tại LCF lấy bằng mớn của
        tàu cân bằng cùng thể tích.</MathText>
      </p>
    </div>
  );
}
