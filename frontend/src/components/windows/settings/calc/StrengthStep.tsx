import type { StrengthResult } from '../../../../types/ship';
import { PassBadge } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { n, out } from '../../../math/tex';
import { Step } from './Step';

const t = String.raw;

/** Bước 12: mômen uốn tại chỗ sát giới hạn nhất. */
export function StrengthStep({ governing }: { governing: NonNullable<StrengthResult['governing']> }) {
  return (
    <Step index={12} title="Sức bền dọc trên nước lặng" tex={[
      t`F(x) = \int_0^x (w - b)\,dx,\qquad M(x) = \int_0^x F\,dx`,
      t`\dfrac{|M|}{M_{cp}} = \dfrac{${n(Math.abs(governing.value), 0)}}{${n(governing.limit, 0)}} = ${out(governing.usage * 100, 0, '%')}`,
    ]}>
      <p className="flex flex-wrap items-center gap-2 text-xs">
        Mômen {governing.value >= 0 ? 'vồng' : 'võng'} <MathText>(t·m) tại x =</MathText> <Num value={governing.x} digits={1} unit="m" fixed /> từ đường vuông góc lái, nơi sát giới hạn nhất. <PassBadge pass={governing.usage <= 1} />
      </p>
    </Step>
  );
}
