import { firstRoot, type GzCurve } from '../../../../services/gzCurve';
import { FEEDER_BEAM as B, FEEDER_LPP as L } from '../../../../services/shipConstants';
import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { n, out } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;

/** Bước 8 và 9: góc nghiêng cân bằng, chu kỳ lắc. */
export function HeelSteps({ ops, curve }: { ops: OpsResult; curve: GzCurve | null }) {
  const stable = ops.gm > 0.05;
  // Góc GZ = 0. GM âm thì tàu thẳng đứng không bền: tìm góc cân bằng khác 0.
  const equilibrium = curve ? firstRoot(curve.gz, ops.gm > 0 ? 0 : 0.5, curve.maxAngle) : Number.NaN;
  const side = Math.abs(ops.tcg) < 5e-4 ? '' : ops.tcg > 0 ? ' về mạn phải' : ' về mạn trái';

  return (
    <>
      <Step index={8} title="Góc nghiêng cân bằng" tex={[
        stable
          ? t`\tan\varphi \approx \dfrac{TCG}{GM} = \dfrac{${n(ops.tcg, 3)}}{${n(ops.gm, 3)}}\;\Rightarrow\;\varphi \approx ${out(ops.heelDeg, 2, '°')}`
          : t`\tan\varphi \approx \dfrac{TCG}{GM}\quad\text{không dùng được khi GM gần 0 hoặc âm}`,
        ...(curve ? [Number.isFinite(equilibrium)
          ? t`GZ(\varphi) = 0\;\Rightarrow\;|\varphi| = ${out(equilibrium, 2, '°')}`
          : t`GZ(\varphi) = 0\;\Rightarrow\;\text{không có góc cân bằng, tàu có thể lật}`] : []),
      ]}>
        <p className="text-xs">
          {stable
            ? <MathText>{`Dòng đầu dùng cho góc nhỏ${side ? `, tàu nghiêng${side}` : ''}. Dòng sau lấy từ đường cong GZ ở bước 10.`}</MathText>
            : Number.isFinite(equilibrium)
              ? <MathText>{'Khi GM gần 0 hoặc âm, góc tàu nằm lại phải lấy từ đường cong GZ ở bước 10.'}</MathText>
              : <MathText>{'GZ âm ở mọi góc đã tính (bước 10), nên không có mômen hồi phục giữ tàu lại.'}</MathText>}
        </p>
      </Step>
      <Step index={9} title="Chu kỳ lắc ngang (QCVN 21)" tex={[
        t`C = 0{,}373 + 0{,}023\,\dfrac{B}{T} - 0{,}043\,\dfrac{L}{100} = 0{,}373 + 0{,}023\times\dfrac{${n(B, 0)}}{${n(ops.draftMid, 3)}} - 0{,}043\times\dfrac{${n(L, 0)}}{100} = ${n(ops.rollC, 4)}`,
        ops.gm > 0
          ? t`T_r = \dfrac{2\,C\,B}{\sqrt{GM}} = \dfrac{2\times ${n(ops.rollC, 4)}\times ${n(B, 0)}}{\sqrt{${n(ops.gm, 3)}}} = ${out(ops.rollPeriod, 1, 's')}`
          : t`T_r = \dfrac{2\,C\,B}{\sqrt{GM}}\quad\text{không xác định khi GM ≤ 0}`,
      ]}>
        <p className="text-xs"><MathText>GM lớn: tàu lắc nhanh và gắt. GM nhỏ: tàu lắc chậm, dự trữ ổn định ít.</MathText></p>
      </Step>
    </>
  );
}
