import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import type { OpsResult } from '../../../../types/ship';
import { formatFixed, formatNumber } from '../../../../utils/math';
import { FormulaCard, type FormulaTone } from '../../../math/FormulaCard';

function heelTone({ gm, heelDeg }: OpsResult): FormulaTone {
  if (isUnstable(gm)) return 'bad';
  const heel = Math.abs(heelDeg);
  return heel < 1.5 ? 'good' : heel < 4 ? 'warn' : 'bad';
}
function heelSide({ gm, heelDeg }: OpsResult): string {
  if (isUnstable(gm)) return 'GM ≤ 0';
  return Math.abs(heelDeg) < 0.05 ? 'Tàu thẳng' : heelDeg > 0 ? 'Lệch mạn phải' : 'Lệch mạn trái';
}
const trimName = (trim: number) => (Math.abs(trim) < 0.05 ? 'Bằng' : trim > 0 ? 'Chúi lái' : 'Chúi mũi');

/** Mười thẻ thông số của trạng thái tải hiện tại. */
export function StabilityCards({ ops }: { ops: OpsResult }) {
  const unstable = isUnstable(ops.gm);
  return (
    <div className="grid gap-2 @min-[420px]:grid-cols-2">
      <FormulaCard title="Lượng chiếm nước" tex="\Delta" value={formatNumber(ops.displacement, 0)} unit="t" />
      <FormulaCard title="KG hiệu chỉnh" tex="KG_{hc} = KG + FSC" value={formatFixed(ops.kgCorr, 2)} unit="m" hint={`thô ${formatFixed(ops.kg, 2)} + FSC ${formatFixed(ops.fsc, 2)}`} />
      <FormulaCard title="GM" tex="GM_0 = KM_T - KG_{hc}" value={formatFixed(ops.gm, 2)} unit="m" tone={ops.gm > 1 ? 'good' : ops.gm > 0.15 ? 'warn' : 'bad'} hint={`KMt ${formatFixed(ops.kmt, 2)} m`} />
      <FormulaCard title="Chu kỳ lắc ban đầu" tex="T_{\varphi} = \dfrac{2\,C\,B}{\sqrt{GM_0}}" value={unstable ? '—' : formatFixed(ops.rollPeriod, 1)} unit="s" hint={`QCVN 21, $C$ = ${formatFixed(ops.rollC, 3)}`} />
      <FormulaCard title="Mớn lái" tex="T_A" value={formatFixed(ops.draftStern, 2)} unit="m" />
      <FormulaCard title="Mớn giữa" tex="T_M" value={formatFixed((ops.draftStern + ops.draftBow) / 2, 2)} unit="m" />
      <FormulaCard title="Mớn mũi" tex="T_F" value={formatFixed(ops.draftBow, 2)} unit="m" />
      <FormulaCard title="Độ chúi" tex="t = T_A - T_F" value={formatFixed(Math.abs(ops.trimByStern), 2)} unit="m" hint={trimName(ops.trimByStern)} tone={Math.abs(ops.trimByStern) < 1.5 ? 'good' : 'warn'} />
      <FormulaCard title="Góc nghiêng ngang" tex="\varphi" value={unstable ? UNSTABLE_LABEL : `${formatFixed(Math.abs(ops.heelDeg), 1)}°`} hint={heelSide(ops)} tone={heelTone(ops)} />
      <FormulaCard title="Hàng hoá (hầm + boong)" tex="W_c" value={formatNumber(ops.cargoWeight, 0)} unit="t" hint={`${ops.cargoTeu} TEU`} />
    </div>
  );
}
