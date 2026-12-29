import type { Moments } from '../../../../services/momentTable';
import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { n, out } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;

/** Bước 1 và 2: lượng chiếm nước, trọng tâm. */
export function LoadSteps({ ops, total }: { ops: OpsResult; total: Moments }) {
  return (
    <>
      <Step index={1} title="Lượng chiếm nước bằng tổng trọng lượng" tex={[
        t`\Delta = \sum w_i = ${out(ops.displacement, 1, 't')}`,
      ]} />
      <Step index={2} title="Trọng tâm tàu từ tổng mômen" tex={[
        t`KG = \dfrac{\sum w_i\,VCG_i}{\Delta} = \dfrac{${n(total.z, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.kg, 3, 'm')}`,
        t`LCG = \dfrac{\sum w_i\,LCG_i}{\Delta} = \dfrac{${n(total.x, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.lcgFromAP, 3, 'm')}`,
        t`TCG = \dfrac{\sum w_i\,TCG_i}{\Delta} = \dfrac{${n(total.y, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.tcg, 3, 'm')}`,
      ]}>
        <p className="text-xs"><MathText>KG tính từ ky, LCG từ đường vuông góc lái, TCG dương về mạn phải.</MathText></p>
      </Step>
    </>
  );
}
