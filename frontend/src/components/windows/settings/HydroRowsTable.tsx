import type { HydrostaticRow } from '../../../types/ship';
import { useRevealActive } from '../../../hooks/useRevealActive';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';

const COLUMNS: [keyof HydrostaticRow, string, number][] = [
  ['draft', '$T$ (m)', 2], ['volume', '∇ (m³)', 0], ['displacement', 'Δ (t)', 0], ['waterplaneArea', 'Aw (m²)', 0],
  ['kb', 'KB', 2], ['bmt', 'BMt', 2], ['kmt', 'KMt', 2], ['bml', 'BMl', 1], ['kml', 'KMl', 1],
  ['lcb', 'LCB', 2], ['lcf', 'LCF', 2], ['tpc', 'TPC', 2], ['mtc', 'MTC', 1], ['cb', 'Cb', 3], ['cwp', 'Cwp', 3],
];

/** Bảng thủy tĩnh theo mớn; dòng `current` được chèn đúng thứ tự mớn và tô nổi. */
export function HydroRowsTable({ rows, current, maxHeight, follow }: {
  rows: HydrostaticRow[]; current: HydrostaticRow | null; maxHeight: string;
  /** Đổi giá trị này thì bảng cuộn lại tới dòng `current`; để trống thì chỉ cuộn khi mở. */
  follow?: unknown;
}) {
  const all = current ? [...rows, current].sort((a, b) => a.draft - b.draft) : rows;
  const boxRef = useRevealActive<HTMLDivElement>(follow);
  return (
    <div ref={boxRef} className={maxHeight + ' overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10'}>
      <table className="w-full border-collapse text-[11px] tabular-nums">
        <thead className="sticky top-0 z-[1] bg-slate-100 dark:bg-slate-800">
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} className="whitespace-nowrap px-2 py-1.5 text-right font-semibold text-slate-600 first:text-left dark:text-slate-300"><MathText>{label}</MathText></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {all.map((row) => (
            <tr
              key={row === current ? 'current' : row.draft}
              data-active={row === current || undefined}
              title={row === current ? 'Trạng thái tải hiện tại' : undefined}
              className={row === current
                ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]'}
            >
              {COLUMNS.map(([key, , digits]) => (
                <td key={key} className="px-2 py-1 text-right first:text-left"><Num value={row[key]} digits={digits} fixed /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
