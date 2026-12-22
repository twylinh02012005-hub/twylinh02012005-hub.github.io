import { slotBay } from '../../services/autoStow';
import { FC } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectStowage } from '../../features/stowage/stowageSlice';
import { PORTS } from '../../services/stowage';
import { Button } from '../ui';

/** Bãi chứa container - hiển thị thông tin tổng quan */
export const ContainerYard: FC = ({
}) => {
  const dispatch = useAppDispatch();
  const stowage = useAppSelector(selectStowage);

  return (
    <div className="p-4 max-w-[420px]">
      <h3 className="text-sm font-semibold mb-2">Bãi chứa container</h3>

      <p className="text-[10px] mb-2">
        Sơ đồ xếp dỡ container theo cảng: Đà Nẵng (xanh dương), Hải Phòng (cam), Hồng Kông (xanh lá).
      </p>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <p className="text-[10px]">Container</p>
          <p className="font-mono font-bold">{stowage.containers.length}</p>
        </div>
        <div>
          <p className="text-[10px]">TEU</p>
          <p className="font-mono font-bold">{stowage.containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0)}</p>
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
                  <tr key={container.id} className="text-slate-500 odd:bg-slate-800 dark:odd:bg-white/[0.02]">
                    <td className="px-2 py-1">
                      <span className="font-mono">Bay {slotBay(container)}</span>
                    </td>
                    <td className="px-2 py-1 font-mono">{container.weight} t</td>
                    <td className="px-2 py-1">
                      <span className={`inline-block px-1 py-0.5 rounded ${portInfo.color}`}>
                        {portInfo.name.split(' ')[0]}
                      </span>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-3 gap-1 text-[10px]">
        {PORTS.map((port) => (
          <div key={port.id} className={`p-1.5 rounded ${port.color} opacity-30`}>
            <div className="font-medium">{port.name}</div>
            <div className="font-mono">{stowage.containers.filter((c) => c.port === port.id).length} container</div>
          </div>
        ))}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-600/30 dark:border-white/10">
        <Button
          variant="outline"
          size="sm"
          onClick={() => dispatch({ type: 'stowagePlan' } as any)}
          className="w-full text-[10px]"
        >
          <i className="layout-grid size-3 mr-1" /> Sơ đồ xếp dỡ chi tiết
        </Button>
      </div>
    </div>
  );
};
