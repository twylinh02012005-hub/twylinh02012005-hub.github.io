import type { GzCurve } from '../../../../services/gzCurve';
import type { ImoCriterion, OpsResult } from '../../../../types/ship';
import { CriteriaList } from '../../../math/CriteriaList';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { n, out } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;
const ANGLES = [10, 20, 30, 40, 50, 60];
const th = 'px-2.5 py-1 text-right font-semibold';
const td = 'min-w-[4.5rem] px-2.5 py-1 text-right tabular-nums';

/** Bước 10: cánh tay đòn GZ và tiêu chí IMO 2.2. */
export function GzStep({ ops, curve, criteria }: { ops: OpsResult; curve: GzCurve; criteria: ImoCriterion[] }) {
  const passed = criteria.filter((c) => c.pass).length;
  return (
    <Step index={10} title="Cánh tay đòn ổn định GZ và tiêu chí IMO 2.2" tex={[
      t`GZ(\varphi) = KN(\varphi) - (KG + FSC)\sin\varphi - |TCG|\cos\varphi`,
      t`GZ(30^\circ) = ${n(curve.kn(30), 3)} - ${n(ops.kgCorr, 3)}\times 0{,}5 - ${n(Math.abs(ops.tcg), 3)}\times 0{,}866 = ${out(curve.gz(30), 3, 'm')}`,
    ]}>
      <div className="overflow-x-auto">
        <table className="border-collapse text-xs">
          <tbody>
            <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>φ</MathText></th>{ANGLES.map((a) => <th key={a} className={th}><Num value={a} digits={0} unit="°" /></th>)}</tr>
            <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>KN (m)</MathText></th>{ANGLES.map((a) => <td key={a} className={td}><Num value={curve.kn(a)} digits={3} fixed /></td>)}</tr>
            <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>GZ (m)</MathText></th>{ANGLES.map((a) => <td key={a} className={td}><Num value={curve.gz(a)} digits={3} fixed /></td>)}</tr>
          </tbody>
        </table>
      </div>
      <CriteriaList items={criteria} className="grid gap-x-8 gap-y-1 pt-1 text-xs sm:grid-cols-2" />
      <p className="text-xs">Đạt {passed}/{criteria.length} <MathText>tiêu chí. Diện tích dưới đường GZ tính bằng quy tắc Simpson.</MathText></p>
    </Step>
  );
}
