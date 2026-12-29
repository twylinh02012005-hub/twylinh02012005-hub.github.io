import { useMemo } from 'react';
import { soundingTable, type TankSpec } from '../../../../services/tanks';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { stripe, tableBox, td, th, thead } from '../../../ui/tableStyles';

/** Bảng thước đo của một két: mực đo sang thể tích. */
export function SoundingTable({ tank }: { tank: TankSpec }) {
  const rows = useMemo(() => soundingTable(tank), [tank]);
  return (
    <div className={`max-h-[220px] ${tableBox}`}>
      <table className="w-full border-collapse text-[12px] text-slate-600 dark:text-slate-300">
        <thead className={thead}>
          <tr>{['Mực đo (%)', 'Thước đo (m)', 'Thể tích (m³)', 'Đầy (%)'].map((label) => <th key={label} className={th}><MathText>{label}</MathText></th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.percent} className={stripe}>
              <td className={td}>{row.percent}</td>
              <td className={td}><Num value={row.sounding} fixed /></td>
              <td className={td}><Num value={row.volume} digits={1} fixed /></td>
              <td className={td}><Num value={row.fillPercent} digits={1} fixed /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
