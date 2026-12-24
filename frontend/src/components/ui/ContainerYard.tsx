import { slotBay } from '../../services/autoStow';
import { FC } from 'react';
import { useAppDispatch } from '../../app/hooks';
import { useCalmStowage } from '../../hooks/useCalmStowage';
import { openWindow } from '../../features/windows/windowsSlice';
import { PORTS } from '../../services/stowage';
import { Button } from '../ui';
import { Num } from '../math/Num';

/** Bãi chứa container - hiển thị thông tin tổng quan */
export const ContainerYard: FC = ({
}) => {
  const dispatch = useAppDispatch();
  const stowage = useCalmStowage();

  return (
    <div className="p-4 max-w-[420px]">
      <h3 className="text-sm font-semibold mb-2">Container đang trên tàu</h3>

      <p className="text-[10px] mb-2">
        Chia theo cảng dỡ: {PORTS.map((port) => port.name).join(', ')}.
      </p>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <p className="text-[10px]">Container</p>
          <p className="tabular-nums font-bold">{stowage.containers.length}</p>
        </div>
        <div>
          <p className="text-[10px]">TEU</p>
          <p className="tabular-nums font-bold">{stowage.containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0)}</p>
        </div>
      </div>

      <div className="overflow-auto rounded-lg border border-slate-500/20 dark:border-white/10 bg-slate-900/5 mb-3 max-h-[120px]">
        <table className="w-full text-[10px] tabular-nums">
          <thead>
            <tr>
              <th className="px-2 py-1 text-left font-semibold">Bay/Hàng</th>
              <th className="px-2 py-1 text-left font-semibold">Trọng t.</th>
              <th className="px-2 py-1 text-left font-semibold">Cảng</th>
            </tr>
          </thead>
          <tbody>
            {stowage.containers
              .slice(0, 10)
              .map((container, _i) => {
                const portInfo = PORTS.find((p) => p.id === container.port) ?? PORTS[3];
                return (
                  <tr key={container.id} className="text-slate-500 odd:bg-slate-100 dark:text-slate-300 dark:odd:bg-white/[0.02]">
                    <td className="px-2 py-1">
                      <span className="tabular-nums">Bay {slotBay(container)}</span>
                    </td>
                    <td className="px-2 py-1 tabular-nums"><Num value={container.weight} digits={1} unit="t" /></td>
                    <td className="px-2 py-1">
                      <span className="inline-flex items-center gap-1">
                        <i className="size-2 rounded-full" style={{ backgroundColor: portInfo.color }} />{portInfo.name}
                      </span>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {stowage.containers.length > 10 && <p className="mb-2 text-[10px]">Hiện 10 trong {stowage.containers.length} container.</p>}

      <div className="grid grid-cols-3 gap-1 text-[10px]">
        {PORTS.map((port) => (
          <div key={port.id} className="rounded border-l-4 bg-slate-500/10 p-1.5" style={{ borderColor: port.color }}>
            <div className="font-medium">{port.name}</div>
            <div className="tabular-nums">{stowage.containers.filter((c) => c.port === port.id).length} container</div>
          </div>
        ))}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-600/30 dark:border-white/10">
        <Button
          variant="outline"
          size="sm"
          onClick={() => dispatch(openWindow('stowagePlan'))}
          className="w-full text-[10px]"
        >
          <i className="layout-grid size-3 mr-1" /> Sơ đồ xếp dỡ chi tiết
        </Button>
      </div>
    </div>
  );
};
