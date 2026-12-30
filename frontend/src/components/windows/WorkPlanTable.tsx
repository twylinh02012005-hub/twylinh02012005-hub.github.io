import { useMemo } from 'react';
import { useCalmStowage } from '../../hooks/useCalmStowage';
import { cargoAfterLoading } from '../../features/stowage/stowageSlice';
import { bayCode } from '../../services/autoStow';
import { loadedElsewhere } from '../../services/route';
import { BAY_CENTERS } from '../../services/stowage';
import { workPlan } from '../../services/workPlan';
import { formatNumber } from '../../utils/math';

const BOW_TO_STERN = BAY_CENTERS.map((_, bay) => bay).reverse();

/** Trình tự xếp và dỡ của sơ đồ bay hiện tại. Bấm một ô để xem sơ đồ của bay đó. */
export function WorkPlanTable({ onPickBay }: { onPickBay: (bay: number) => void }) {
  const { containers, lift, origin } = useCalmStowage();
  const cargo = useMemo(() => cargoAfterLoading({ containers, lift }), [containers, lift]);
  const rows = useMemo(() => workPlan(cargo, origin), [cargo, origin]);
  const elsewhere = loadedElsewhere(cargo, origin);
  if (!rows.length) return <p className="text-xs text-slate-600 dark:text-slate-300">Tàu chưa có hàng. Nạp một kịch bản hoặc xếp hàng tự động để xem trình tự.</p>;
  return (
    <div className="max-w-4xl space-y-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-[12.5px] tabular-nums text-slate-700 dark:text-slate-200">
        <thead>
          <tr className="text-slate-600 dark:text-slate-300">
            <th className="py-1 pr-2 text-left font-medium">Công việc</th>
            {BOW_TO_STERN.map((bay) => <th key={bay} className="px-1 py-1 text-center font-medium">Bay {bayCode(bay)}</th>)}
            <th className="py-1 pl-2 text-right font-medium">Tổng</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-slate-200 dark:border-white/10">
              <th scope="row" className="whitespace-nowrap py-1 pr-2 text-left font-medium">{row.label}</th>
              {BOW_TO_STERN.map((bay) => {
                const cell = row.cells[bay];
                return (
                  <td key={bay} className="px-0.5 py-0.5 text-center">
                    {cell ? (
                      <button
                        type="button"
                        onClick={() => onPickBay(bay)}
                        title={`${row.label}, Bay ${bayCode(bay)}: lượt ${cell.turn}, ${cell.count} container, ${formatNumber(cell.tonnes, 0)} t`}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded px-1 py-1 hover:bg-cyan-500/10"
                      >
                        <span className="grid size-[18px] place-items-center rounded-full bg-cyan-700 text-[12px] font-semibold text-white">{cell.turn}</span>
                        {cell.count}
                      </button>
                    ) : <span className="text-slate-600 dark:text-slate-400">–</span>}
                  </td>
                );
              })}
              <td className="py-1 pl-2 text-right font-semibold">{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
        Số trong vòng tròn là lượt làm hàng, số bên cạnh là số container. Hai bay cùng lượt do hai cẩu làm song song, từ giữa tàu ra hai đầu.
        {` Hàng xếp tính tại ${origin}, cảng tàu đang cập.`}
        {elsewhere.before > 0 && ` Có ${elsewhere.before} container quá cảnh đã ở trên tàu, không phải xếp.`}
        {elsewhere.after > 0 && ` Có ${elsewhere.after} container ghi xếp tại cảng tàu chưa tới, không tính vào lượt này.`}
      </p>
    </div>
  );
}
