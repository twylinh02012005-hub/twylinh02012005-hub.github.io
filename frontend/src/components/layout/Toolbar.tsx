import { Info, Moon, RotateCw, Settings2, Ship, Sigma, SlidersHorizontal, Sun } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { selectShip } from '../../features/ship/shipSlice';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from '../../services/containerShip';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { formatNumber } from '../../utils/math';
import { Katex } from '../math/Katex';
import { Button } from '../ui';

export function Toolbar() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectSettings);
  const ship = useAppSelector(selectShip);
  const shipName = (ship.meta?.name ?? 'SV Feeder 1200').replace(/[\\{}$&#^_~]/g, ' ').trim();
  const draftMax = formatNumber(FEEDER_DESIGN_DRAFT, 1).replace(',', '{,}');
  const shipTex =
    `\\text{${shipName}} \\;\\vert\\; L_{pp}=${FEEDER_LPP}\\,\\mathrm{m}` +
    ` \\;\\vert\\; B=${FEEDER_BEAM}\\,\\mathrm{m}` +
    ` \\;\\vert\\; D=${FEEDER_DEPTH}\\,\\mathrm{m}` +
    ` \\;\\vert\\; T_{\\max}=${draftMax}\\,\\mathrm{m}`;

  return (
    <header className="col-span-full z-20 flex h-12 items-center gap-2 border-b border-slate-200 bg-white/80 px-3 backdrop-blur dark:border-white/10 dark:bg-slate-950/70">
      <div className="flex items-center gap-2 pr-1">
        <span className="grid size-7 place-items-center rounded-lg bg-cyan-500 text-slate-950">
          <Ship className="size-4" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Tính ổn định</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Point Cloud Workbench</p>
        </div>
      </div>

      <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block dark:bg-white/10" />

      <Button
        variant="ghost"
        size="sm"
        className="hidden sm:inline-flex"
        onClick={() => dispatch(toggleWindow('model'))}
        title="Thông tin mô hình"
      >
        <Katex tex={shipTex} className="text-[13px] text-slate-600 dark:text-slate-300" />
      </Button>

      <div className="ml-auto flex items-center gap-1">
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
