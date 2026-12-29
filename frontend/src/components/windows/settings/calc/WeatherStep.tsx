import type { OpsResult, WeatherResult } from '../../../../types/ship';
import { PassBadge } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { n, out } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;

/** Bước 11: tiêu chuẩn thời tiết. */
export function WeatherStep({ ops, weather }: { ops: OpsResult; weather: WeatherResult }) {
  return (
    <Step index={11} title="Tiêu chuẩn thời tiết QCVN 21" tex={[
      t`l_{w1} = \dfrac{P\,A\,Z}{1000\,g\,\Delta} = \dfrac{${n(weather.windPressure, 0)}\times ${n(weather.windArea, 1)}\times ${n(weather.leverZ)}}{1000\times 9{,}81\times ${n(ops.displacement, 1)}} = ${out(weather.lw1, 4, 'm')},\qquad l_{w2} = 1{,}5\,l_{w1} = ${out(weather.lw2, 4, 'm')}`,
      t`\varphi_0 = ${out(weather.phi0, 1, '°')} \;(\text{giới hạn } ${n(weather.phi0Limit, 1)}^\circ),\qquad \varphi_1 = 109\,k\,X_1 X_2\sqrt{r\,S} = ${n(weather.phi1Exact, 1)}^\circ \to ${out(weather.phi1, 0, '°')}`,
      t`k = ${n(weather.k, 3)},\quad X_1 = ${n(weather.X1, 3)},\quad X_2 = ${n(weather.X2, 3)},\quad r = ${n(weather.r, 3)},\quad S = ${n(weather.s, 3)}`,
      t`a = ${out(weather.areaA, 3, 'm·rad')},\qquad b = ${out(weather.areaB, 3, 'm·rad')}`,
    ]}>
      <p className="flex flex-wrap items-center gap-2 text-xs">{Number.isFinite(weather.areaA) ? <MathText>{'Đạt khi φ₀ không vượt giới hạn và b ≥ a.'}</MathText> : <MathText>{'Đường GZ không cắt cánh tay đòn gió l_w2 nên không tính được diện tích $a$.'}</MathText>} <PassBadge pass={weather.pass} /></p>
    </Step>
  );
}
