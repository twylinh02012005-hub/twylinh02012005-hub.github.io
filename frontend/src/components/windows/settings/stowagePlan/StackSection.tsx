import { bayCode } from '../../../../services/autoStow';
import { BAY_CENTERS } from '../../../../services/stowage';
import { Button } from '../../../ui';
import { BayDiagram } from '../../BayDiagram';

const BOW_TO_STERN = BAY_CENTERS.map((_, bay) => bay).reverse();

/** Mặt cắt đứng của bay đang xem. */
export function StackSection({ bay, onPick }: { bay: number; onPick: (bay: number) => void }) {
  return (
    <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Chiếu đứng theo bay:</span>
        {BOW_TO_STERN.map((item) => (
          <Button key={item} variant="outline" size="sm" active={bay === item} onClick={() => onPick(item)}>Bay {bayCode(item)}</Button>
        ))}
      </div>
      {/* Mốc cqw: hai mặt cắt chia đôi bề rộng khung nên luôn nằm cạnh nhau. */}
      <div style={{ containerType: 'inline-size' }}><BayDiagram bay={bay} /></div>
    </section>
  );
}
