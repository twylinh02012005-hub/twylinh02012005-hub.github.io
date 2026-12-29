import clsx from 'clsx';
import { criterionDigits } from '../../services/criteria';
import type { ImoCriterion } from '../../types/ship';
import { PassBadge } from './FormulaStep';
import { MathText } from './MathText';
import { Num } from './Num';

/** Danh sách tiêu chí: tên, trị số, yêu cầu tối thiểu và kết luận. */
export function CriteriaList({ items, className, itemClassName }: { items: readonly ImoCriterion[]; className?: string; itemClassName?: string }) {
  return (
    <ul className={clsx('text-slate-600 dark:text-slate-300', className)}>
      {items.map((item) => {
        const digits = criterionDigits(item.unit);
        return (
          <li key={item.id} className={clsx('flex items-center justify-between gap-2', itemClassName)}>
            <span className="min-w-0"><MathText>{item.label}</MathText></span>
            <span className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
              <span><b><Num value={item.value} digits={digits} fixed /></b> <MathText>≥</MathText> <Num value={item.required} digits={digits} unit={item.unit} fixed /></span>
              <span className="flex w-[74px] justify-end"><PassBadge pass={item.pass} /></span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
