import { Info, Moon, RotateCw, Settings2, Ship, Sigma, SlidersHorizontal, Sun, type LucideIcon } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSettings, updateSettings } from '../../features/settings/settingsSlice';
import { toggleWindow } from '../../features/windows/windowsSlice';
import { Button } from '../ui';
import { ShipSummary } from './ShipSummary';

function IconButton({ icon: Icon, title, active, onClick }: { icon: LucideIcon; title: string; active?: boolean; onClick: () => void }) {
  return <Button variant="ghost" size="sm" active={active} onClick={onClick} title={title}><Icon className="size-4" /></Button>;
}

export function Toolbar() {
  const dispatch = useAppDispatch();
  const { theme, autoRotate } = useAppSelector(selectSettings);

  return (
    <header className="col-span-full z-20 flex min-h-14 flex-wrap short:min-h-0 short:flex-nowrap short:py-0.5 items-center gap-2 border-b border-slate-200 bg-white px-3 py-1 dark:border-white/10 dark:bg-slate-950">
      <div className="flex items-center gap-2 pr-1">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-cyan-500 text-slate-950"><Ship className="size-4" /></span>
        <p className="text-sm font-semibold short:max-md:sr-only leading-tight text-slate-900 dark:text-white">MÔ PHỎNG XẾP DỠ VÀ ỔN ĐỊNH TÀU CONTAINER</p>
      </div>
      <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block dark:bg-white/10" />
      <ShipSummary />

      <div className="ml-auto flex flex-wrap items-center gap-1 short:flex-nowrap">
        <Button size="sm" variant="ghost" onClick={() => dispatch(toggleWindow('generalArrangement'))}>Bố trí chung</Button>
        <Button size="sm" variant="ghost" onClick={() => dispatch(toggleWindow('dossierHub'))}>Hồ sơ</Button>
        <IconButton icon={RotateCw} title="Tự xoay" active={autoRotate} onClick={() => dispatch(updateSettings({ autoRotate: !autoRotate }))} />
        <IconButton icon={Settings2} title="Giao diện" onClick={() => dispatch(toggleWindow('appearance'))} />
        <IconButton icon={Sigma} title="Thuật toán" onClick={() => dispatch(toggleWindow('algorithm'))} />
        <IconButton icon={SlidersHorizontal} title="Đám mây điểm" onClick={() => dispatch(toggleWindow('pointCloud'))} />
        <IconButton icon={theme === 'dark' ? Sun : Moon} title="Đổi chủ đề" onClick={() => dispatch(updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' }))} />
        <IconButton icon={Info} title="Giới thiệu" onClick={() => dispatch(toggleWindow('about'))} />
      </div>
    </header>
  );
}
