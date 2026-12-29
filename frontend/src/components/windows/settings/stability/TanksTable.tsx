import type { OpsResult } from '../../../../types/ship';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { stripe, td, tdText, th, thText } from '../../../ui/tableStyles';

/** Mức đầy, trọng tâm và mômen mặt thoáng của từng két; két lưng chừng tô vàng. */
export function TanksTable({ tanks }: { tanks: OpsResult['tanks'] }) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[440px] border-collapse text-[11px]">
        <thead className="bg-slate-100 dark:bg-slate-800">
          <tr>
            <th className={thText}>Két</th>
            <th className={th}>Đầy %</th>
            <th className={th}><MathText>$w$ (t)</MathText></th>
            <th className={th}><MathText>z (m)</MathText></th>
            <th className={th}><MathText>x (m)</MathText></th>
            <th className={th}><MathText>i (m⁴)</MathText></th>
            <th className={th}><MathText>FSM (t·m)</MathText></th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {tanks.map((tank) => (
            <tr key={tank.id} className={tank.slack ? 'bg-amber-500/[0.07]' : stripe}>
              <td className={tdText}>{tank.name}</td>
              <td className={td}><Num value={tank.fill * 100} digits={0} fixed /></td>
              <td className={td}><Num value={tank.weight} digits={1} fixed /></td>
              <td className={td}><Num value={tank.vcg} fixed /></td>
              <td className={td}><Num value={tank.lcgFromAP} digits={1} fixed /></td>
              <td className={td}>{tank.slack ? <Num value={tank.inertia} digits={0} fixed /> : '—'}</td>
              <td className={td}>{tank.slack ? <Num value={tank.fsm} digits={0} fixed /> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
