import { FEEDER_LPP as L } from '../../../../services/shipConstants';
import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { n, out, p } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;

/** Bước 3 đến 7: thủy tĩnh, mặt thoáng, GM, độ chúi, mớn hai đầu. */
export function HydroSteps({ ops }: { ops: OpsResult }) {
  return (
    <>
      <Step index={3} title="Thể tích chiếm nước, mớn nước và các yếu tố thủy tĩnh" tex={[
        t`\nabla = \dfrac{\Delta}{\rho} = \dfrac{${n(ops.displacement, 1)}}{${n(ops.density, 3)}} = ${out(ops.volume, 1, 'm³')}\;\Rightarrow\; T = ${out(ops.draftMid, 3, 'm')}`,
        t`KM = KB + BM = ${n(ops.kb, 3)} + ${n(ops.bmt, 3)} = ${out(ops.kmt, 3, 'm')}`,
        t`MCTC = \dfrac{\Delta\,GM_L}{100\,L} = \dfrac{${n(ops.displacement, 1)}\times ${n(ops.gml)}}{100\times ${n(L, 0)}} = ${out(ops.mctc, 1, 't·m/cm')}`,
        t`LCB = ${n(ops.lcbFromAP)}\ \text{m},\quad LCF = ${n(ops.lcfFromAP)}\ \text{m},\quad TPC = ${n(ops.tpc)}\ \text{t/cm}`,
      ]}>
        <p className="text-xs"><MathText>$T$ là mớn tại LCF, tìm từ đường cong thể tích ∇(T) của vỏ tàu.</MathText></p>
      </Step>
      <Step index={4} title="Hiệu chỉnh mặt thoáng trong các két không đầy" tex={[
        t`FSC = \dfrac{\sum FSM}{\Delta} = \dfrac{${n(ops.fsm, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.fsc, 3, 'm')},\qquad FSM = \rho_{l}\,\dfrac{l\,b^3}{12\,n^2}`,
      ]}>
        <p className="text-xs">l, b là chiều dài và chiều rộng mặt thoáng; n là số ngăn chia theo chiều rộng két. Đang có {ops.tanks.filter((x) => x.slack).length} két lưng.</p>
      </Step>
      <Step index={5} title="Chiều cao thế vững" tex={[
        t`GM = KM - (KG + FSC) = ${n(ops.kmt, 3)} - ${n(ops.kgCorr, 3)} = ${out(ops.gm, 3, 'm')}`,
      ]} />
      <Step index={6} title="Hiệu số mớn nước (dương là chúi lái)" tex={[
        t`t = \dfrac{\Delta\,(LCB - LCG)}{100\,MCTC} = \dfrac{${n(ops.displacement, 1)}\times(${n(ops.lcbFromAP, 3)} - ${n(ops.lcgFromAP, 3)})}{100\times ${n(ops.mctc, 1)}} = ${out(ops.trimByStern, 3, 'm')}`,
      ]} />
      <Step index={7} title="Mớn lái và mớn mũi" tex={[
        t`T_A = T + t\,\dfrac{LCF}{L} = ${n(ops.draftMid, 3)} + ${p(ops.trimByStern, 3)}\times\dfrac{${n(ops.lcfFromAP)}}{${n(L, 0)}} = ${out(ops.draftStern, 3, 'm')}`,
        t`T_F = T - t\,\dfrac{L - LCF}{L} = ${n(ops.draftMid, 3)} - ${p(ops.trimByStern, 3)}\times\dfrac{${n(L - ops.lcfFromAP)}}{${n(L, 0)}} = ${out(ops.draftBow, 3, 'm')}`,
      ]} />
    </>
  );
}
