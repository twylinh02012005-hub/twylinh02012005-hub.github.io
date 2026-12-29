import { useMemo } from 'react';
import { useCalmStowage } from '../../../../hooks/useCalmStowage';
import { outermostCargo } from '../../../../services/arrangementCargo';
import { TANKS } from '../../../../services/tanks';
import { ArrowInText } from '../../../ui/icons';
import { TankPlan, TankProfile } from './TankViews';

/** Vị trí và mức đầy của các két ở hai hình chiếu; bấm vào két để chọn. */
export function TankDiagram({ fills, selected, onSelect }: { fills: Map<string, number>; selected: string; onSelect: (id: string) => void }) {
  const { containers, colorBy } = useCalmStowage();
  const cargo = useMemo(() => outermostCargo(containers), [containers]);
  // Vẽ két đang chọn sau cùng để khung đỏ không bị két bên cạnh che.
  const tanks = useMemo(() => [...TANKS].sort((a, b) => Number(a.id === selected) - Number(b.id === selected)), [selected]);
  const view = { tanks, fills, selected, onSelect };

  return (
    <div className="overflow-x-auto">
      <div className="mx-auto min-w-[680px] max-w-[1080px] space-y-1 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between text-[11px] font-semibold"><span><ArrowInText back /> LÁI</span><span>Hình chiếu đứng, nhìn từ mạn phải</span><span>MŨI <ArrowInText /></span></div>
        <TankProfile {...view} cargo={cargo} colorBy={colorBy} />
        <div className="flex justify-between text-[11px] font-semibold"><span className="text-red-600 dark:text-red-400">MẠN TRÁI (PORT)</span><span>Mặt bằng két: màu càng đậm thì két càng đầy</span></div>
        <TankPlan {...view} />
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">MẠN PHẢI (STARBOARD)</p>
      </div>
    </div>
  );
}
