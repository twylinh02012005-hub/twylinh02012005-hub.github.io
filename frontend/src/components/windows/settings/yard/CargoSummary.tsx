import { LayoutGrid } from 'lucide-react';
import { useMemo } from 'react';
import { useAppDispatch } from '../../../../app/hooks';
import { openWindow } from '../../../../features/windows/windowsSlice';
import { cargoByPort } from '../../../../services/cargoByPort';
import { countTeu, type CargoContainer } from '../../../../services/stowage';
import { SectionTitle } from '../../../math/FormulaStep';
import { Num } from '../../../math/Num';
import { Button } from '../../../ui';
import { PortDot } from '../../../ui/PortDot';
import { stripe, tableBox, td, tdText, th, thText } from '../../../ui/tableStyles';

/** Hàng đang trên tàu theo cảng dỡ, có dòng tổng. */
export function CargoSummary({ containers }: { containers: CargoContainer[] }) {
  const dispatch = useAppDispatch();
  const ports = useMemo(() => cargoByPort(containers), [containers]);
  return (
    <section>
      <SectionTitle aside={(
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('stowagePlan'))}><LayoutGrid className="size-3.5" />Sơ đồ xếp dỡ chi tiết</Button>
      )}>Hàng trên tàu</SectionTitle>
      <div className={tableBox}>
        <table className="w-full table-fixed border-collapse text-[12px] text-slate-600 dark:text-slate-300">
          <thead className="bg-slate-100 dark:bg-slate-800">
            <tr><th className={thText}>Cảng dỡ</th><th className={th}>Container</th><th className={th}>TEU</th><th className={th}>Khối lượng (t)</th></tr>
          </thead>
          <tbody>
            {ports.map((port) => (
              <tr key={port.id} className={stripe}>
                <td className={tdText}><span className="inline-flex items-center gap-1.5"><PortDot color={port.color} />{port.name}</span></td>
                <td className={td}>{port.count}</td>
                <td className={td}>{port.teu}</td>
                <td className={td}><Num value={port.tonnes} digits={1} fixed /></td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-100 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <tr>
              <td className={tdText}>Tổng</td>
              <td className={td}>{containers.length}</td>
              <td className={td}>{countTeu(containers)}</td>
              <td className={td}><Num value={ports.reduce((sum, port) => sum + port.tonnes, 0)} digits={1} fixed /></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
