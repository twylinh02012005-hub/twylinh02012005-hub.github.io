import type { BayAction } from '../../../../features/stowage/bayClick';
import { bayCode } from '../../../../services/autoStow';
import { BAY_CENTERS, LPP, type CargoContainer } from '../../../../services/stowage';
import { formatNumber } from '../../../../utils/math';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import type { BayLabels } from '../../bay/BayCell';
import { BayDiagram } from '../../BayDiagram';

const place = (bay: number) =>
  bay === BAY_CENTERS.length - 1 ? 'mũi' : bay === 0 ? 'lái, sát lầu' : `cách AP ${formatNumber(BAY_CENTERS[bay] + LPP / 2, 1)} m`;

/** Khung của một bay: số bay, vị trí dọc tàu, số container, khối lượng và mặt cắt. */
export function BayCard({ bay, containers, mode, labels }: { bay: number; containers: CargoContainer[]; mode: BayAction; labels: BayLabels }) {
  const items = containers.filter((c) => c.bay === bay);
  return (
    <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
      <header className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          BAY {bayCode(bay)}
          <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">(<MathText>{place(bay)}</MathText>)</span>
        </span>
        <span className="text-[12px] tabular-nums text-slate-600 dark:text-slate-300">
          {items.length} cont · <Num value={items.reduce((sum, c) => sum + c.weight, 0)} digits={0} unit="t" />
        </span>
      </header>
      <BayDiagram bay={bay} mode={mode} labels={labels} compact />
    </section>
  );
}
