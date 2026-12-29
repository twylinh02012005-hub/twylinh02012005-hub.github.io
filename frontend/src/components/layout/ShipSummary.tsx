import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectShip } from '../../features/ship/shipSlice';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { bayPlanCapacityTeu } from '../../services/autoStow';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LPP } from '../../services/shipConstants';
import { Katex } from '../math/Katex';
import { Num } from '../math/Num';

/** Tên, kích thước và sức chở của tàu; bấm để xem thông tin mô hình. */
export function ShipSummary() {
  const dispatch = useAppDispatch();
  const ship = useAppSelector(selectShip);
  const shipName = (ship.meta?.name ?? 'SV Feeder 1200').replace(/[\\{}$&#^_~]/g, ' ').trim();
  const shipCells = [
    shipName,
    <><Katex tex="L_{pp}" label="Lpp" /> = {FEEDER_LPP} m</>,
    <><Katex tex="B" label="B" /> = {FEEDER_BEAM} m</>,
    <><Katex tex="D" label="D" /> = {FEEDER_DEPTH} m</>,
  ];
  const openModel = () => dispatch(toggleWindow('model'));

  return (
    <table
      role="button"
      tabIndex={0}
      title="Thông tin mô hình"
      onClick={openModel}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openModel();
        }
      }}
      className="hidden cursor-pointer border-collapse overflow-hidden rounded-md font-sans text-[13px] font-medium lining-nums tabular-nums text-slate-600 outline-none ring-1 ring-slate-200 transition-colors hover:bg-slate-900/[0.03] focus-visible:ring-2 focus-visible:ring-cyan-500 lg:table dark:text-slate-300 dark:ring-white/10 dark:hover:bg-white/5"
    >
      <tbody>
        <tr>
          {shipCells.map((content, index) => (
            <td
              key={index}
              className="whitespace-nowrap border-l border-slate-200 px-2.5 py-1 first:border-l-0 dark:border-white/10"
            >
              {content}
            </td>
          ))}
          <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-1 dark:border-white/10" title="Số ô 20 feet hợp lệ theo sơ đồ Bay, chưa xét giới hạn trọng lượng">
            Sức chở: <Num value={bayPlanCapacityTeu()} digits={0} /> TEU
          </td>
        </tr>
      </tbody>
    </table>
  );
}
