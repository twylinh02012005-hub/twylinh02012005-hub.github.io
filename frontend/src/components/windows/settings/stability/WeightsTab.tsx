import { useCalmStowage } from '../../../../hooks/useCalmStowage';
import { useUi } from '../../../../hooks/useUi';
import { withEmptyBays } from '../../../../services/momentTable';
import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { Disclosure } from '../../../ui/icons';
import { ItemsTable } from './ItemsTable';
import { TanksTable } from './TanksTable';
import { WeightFormulas } from './WeightFormulas';

/** Bảng trọng lượng và trọng tâm. */
export function WeightsTab({ ops }: { ops: OpsResult }) {
  const { lift } = useCalmStowage();
  const [showTanks, setShowTanks] = useUi('calcTanksOpen');
  const [showWeights, setShowWeights] = useUi('calcWeightsOpen');
  const [showFormulas, setShowFormulas] = useUi('calcFormulasOpen');

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
        <MathText>Toạ độ: $z$ (VCG) đo từ đường cơ bản (ky), $x$ (LCG) đo từ đường vuông góc lái AP, $y$ (TCG) dương về mạn phải. Hàng
        được gộp theo bay và vùng (hầm/boong); mỗi container 40′ có trọng tâm tại giữa khối.</MathText>
      </p>
      <Disclosure open={showWeights} onToggle={() => setShowWeights(!showWeights)}>Bảng trọng lượng và trọng tâm</Disclosure>
      {showWeights && <ItemsTable items={ops.items} rows={lift ? withEmptyBays(ops.items, [...lift.done, ...lift.queue]) : ops.items} />}

      <Disclosure open={showFormulas} onToggle={() => setShowFormulas(!showFormulas)}>Công thức và số liệu tính toán</Disclosure>
      {showFormulas && <WeightFormulas ops={ops} />}

      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <Disclosure open={showTanks} onToggle={() => setShowTanks(!showTanks)}>
          Bảng két: mức đầy, trọng tâm, mômen mặt thoáng ({ops.tanks.filter((x) => x.slack).length} két lưng chừng)
        </Disclosure>
        {showTanks && <TanksTable tanks={ops.tanks} />}
        <p className="mt-1 text-[12px] text-slate-600 dark:text-slate-300">
          <MathText>Nước dằn bơm theo nhóm từ lái lên mũi (két lái → két đáy 4 → két mạn 4 → … → két mũi), mỗi lúc chỉ một nhóm
          lưng chừng. Két coi là lưng chừng khi 2 % &lt; mức đầy &lt; 98 %. Trọng tâm chất lỏng</MathText> <MathText>{'$z = z_{\\text{đáy}} + \\tfrac{1}{2}h_{\\text{lỏng}}$'}</MathText>.
        </p>
      </section>
    </div>
  );
}
