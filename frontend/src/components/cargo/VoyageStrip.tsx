import clsx from 'clsx';
import { ArrowRight, Check, Ship } from 'lucide-react';
import type { ReactNode } from 'react';
import { DISCHARGE_PORTS, LOAD_PORTS } from '../../services/route';
import { PortBadge } from '../ui/PortDot';

/** Một cảng trên hành trình; vạch dọc nối xuống cảng kế tiếp trong cột. */
function Stop({ mark, name, state, current, className }: { mark: ReactNode; name: string; state: string; current?: boolean; className?: string }) {
  return (
    <li aria-current={current ? 'step' : undefined}
      className="relative flex min-w-0 items-center gap-1.5 pb-1 before:absolute before:bottom-0 before:left-[8.5px] before:top-[18px] before:w-px before:bg-slate-400 last:pb-0 last:before:hidden dark:before:bg-slate-500">
      {mark}
      <span className={clsx('truncate', className)}>{name}<span className="sr-only">, {state}</span></span>
    </li>
  );
}

const RING = 'grid size-[18px] shrink-0 place-items-center rounded-full border';

/** Hành trình của tàu: cột trái là các cảng xếp, cột phải là các cảng dỡ, đều đọc từ trên xuống. */
export function VoyageStrip({ berth }: { berth: string }) {
  const here = LOAD_PORTS.indexOf(berth);
  return (
    <div role="group" aria-label="Hành trình" className="grid grid-cols-2 gap-x-2 text-[12px]">
      <span className="mb-1 flex items-center justify-between font-semibold">Xếp hàng<ArrowRight aria-hidden className="size-3.5 opacity-70" /></span>
      <span className="mb-1 font-semibold">Dỡ hàng</span>
      <ol aria-label="Các cảng xếp">
        {LOAD_PORTS.map((name, i) => (i === here
          ? <Stop key={name} name={name} state="tàu đang cập" current className="font-bold text-cyan-800 dark:text-cyan-200"
            mark={<span className={clsx(RING, 'border-cyan-700 bg-cyan-700 text-white')}><Ship aria-hidden className="size-3" /></span>} />
          : i < here
            ? <Stop key={name} name={name} state="đã qua" className="text-slate-500 dark:text-slate-400"
              mark={<span className={clsx(RING, 'border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400')}><Check aria-hidden className="size-3" /></span>} />
            : <Stop key={name} name={name} state="sắp ghé" mark={<span className={clsx(RING, 'border-slate-500 dark:border-slate-400')} />} />))}
      </ol>
      <ol aria-label="Các cảng dỡ">
        {DISCHARGE_PORTS.map((port) => <Stop key={port.id} name={port.name} state={`dỡ thứ ${port.dischargeOrder}`} mark={<PortBadge port={port} />} />)}
      </ol>
    </div>
  );
}
