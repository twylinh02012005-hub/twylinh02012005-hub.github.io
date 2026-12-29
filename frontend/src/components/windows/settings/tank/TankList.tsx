import { useRevealActive } from '../../../../hooks/useRevealActive';
import { tankCode } from '../../../../services/tankLayout';
import { TANKS } from '../../../../services/tanks';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { activeRow, stripe, tableBox, td, tdText, th, thead, thText } from '../../../ui/tableStyles';

/** Bảng mọi két; bấm một dòng để chọn, dòng đang chọn luôn nằm trong tầm nhìn. */
export function TankList({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const boxRef = useRevealActive<HTMLDivElement>(selected);
  return (
    <div ref={boxRef} className={`max-h-[240px] ${tableBox}`}>
      <table className="w-full min-w-[460px] border-collapse text-[12px] text-slate-600 dark:text-slate-300">
        <thead className={thead}>
          <tr>
            <th className={thText}>Két</th>
            <th className={thText}>Vị trí</th>
            <th className={th}><MathText>Dung tích (m³)</MathText></th>
            <th className={th}><MathText>Thước đầy (m)</MathText></th>
            <th className={th}><MathText>ρ (t/m³)</MathText></th>
          </tr>
        </thead>
        <tbody>
          {TANKS.map((tank) => (
            <tr key={tank.id} data-active={tank.id === selected || undefined} onClick={() => onSelect(tank.id)}
              className={`cursor-pointer hover:bg-cyan-500/10 ${tank.id === selected ? activeRow : stripe}`}>
              <td className={tdText}><b>{tankCode(tank.id)}</b> · {tank.name}</td>
              <td className={tdText}>{tank.position}</td>
              <td className={td}><Num value={tank.capacity} digits={0} fixed /></td>
              <td className={td}><Num value={tank.soundingFull} digits={1} fixed /></td>
              <td className={td}><Num value={tank.specificGravity} digits={3} fixed /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
