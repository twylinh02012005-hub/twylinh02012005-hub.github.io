import { Info, Moon, RotateCw, Settings2, Ship, Sigma, SlidersHorizontal, Sun } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { selectShip } from '../../features/ship/shipSlice';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LPP } from '../../services/shipConstants';
import { bayPlanCapacityTeu } from '../../services/autoStow';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { Button } from '../ui';
import { Katex } from '../math/Katex';
import { Num } from '../math/Num';

export function Toolbar() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);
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
    <header className="col-span-full z-20 flex min-h-14 flex-wrap py-1 items-center gap-2 border-b border-slate-200 bg-white/80 px-3 backdrop-blur dark:border-white/10 dark:bg-slate-950/70">
      <div className="flex items-center gap-2 pr-1">
        <span className="grid size-7 place-items-center rounded-lg bg-cyan-500 text-slate-950">
          <Ship className="size-4" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">MÔ PHỎNG XẾP DỠ VÀ ỔN ĐỊNH TÀU CONTAINER</p>
        </div>
      </div>

      <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block dark:bg-white/10" />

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

      <div className="ml-auto flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" onClick={() => dispatch(toggleWindow("generalArrangement"))}>Bố trí chung</Button>
        <Button size="sm" variant="ghost" onClick={() => dispatch(toggleWindow("dossierHub"))}>Hồ sơ</Button>
        <Button
          variant="ghost"
          size="sm"
          active={settings.autoRotate}
          onClick={() => dispatch(updateSettings({ autoRotate: !settings.autoRotate }))}
          title="Tự xoay"
        >
          <RotateCw className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch(toggleWindow('appearance'))}
          title="Giao diện"
        >
          <Settings2 className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch(toggleWindow('algorithm'))}
          title="Thuật toán"
        >
          <Sigma className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch(toggleWindow('pointCloud'))}
          title="Đám mây điểm"
        >
          <SlidersHorizontal className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            dispatch(updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }))
          }
          title="Đổi chủ đề"
        >
          {settings.theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch(toggleWindow('about'))}
          title="Giới thiệu"
        >
          <Info className="size-4" />
        </Button>
      </div>
    </header>
  );
}
