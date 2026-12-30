import { useMemo } from 'react';
import { portName } from '../../features/stowage/labels';
import { nextLoad, noSlotReason, type NextLoad } from '../../features/stowage/slotFinder';
import { cargoAfterLoading } from '../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../hooks/useCalmStowage';
import { slotBay, tierCode } from '../../services/autoStow';
import { WarnIcon } from '../ui/icons';

const ZONE = { hold: 'hầm', deck: 'boong' } as const;

/** Vì sao chỗ đó đi cảng đó. */
function reason({ place, port, why }: NextLoad): string {
  const name = portName(port);
  if (why === 'below') return `Bên dưới có hàng ${name}, không đặt hàng dỡ sau lên trên.`;
  if (why === 'level') return `Cùng tầng này đang là hàng ${name}.`;
  if (why === 'usual') return place.zone === 'deck' ? 'Hàng dỡ đầu tiên nằm trên cùng.' : port === 'hongkong' ? 'Hàng dỡ sau cùng nằm dưới đáy.' : 'Hàng dỡ thứ hai nằm giữa.';
  return 'Không đè lên hàng dỡ trước.';
}

/** Xem trước nút "Xếp một container": container kế tiếp nằm đâu, đi cảng nào và vì sao. */
export function NextLoadNote() {
  const { containers, lift, placement, feet, selectedPort } = useCalmStowage();
  const busy = lift?.kind === 'discharge' || !!lift?.viewing;
  const state = useMemo(() => ({ containers: cargoAfterLoading({ containers, lift }), placement, feet, selectedPort }),
    [containers, lift, placement, feet, selectedPort]);
  const next = useMemo(() => (busy ? null : nextLoad(state)), [busy, state]);
  if (busy) return null;
  if (!next) return <small className="text-amber-700 dark:text-amber-400"><WarnIcon /> {noSlotReason(state)}</small>;
  const { place, port, buried } = next;
  return (
    <div role="note" aria-label="Container kế tiếp" className="rounded-md border border-slate-300 px-2 py-1.5 text-[12px] dark:border-white/15">
      <p>Container kế tiếp: <strong>{portName(port)}</strong>, Bay {slotBay(place)}, {ZONE[place.zone]}, tầng {tierCode(place.zone, place.tier)}.</p>
      {buried > 0
        ? <p className="mt-0.5 text-amber-700 dark:text-amber-400"><WarnIcon /> Sẽ đè lên {buried} container dỡ trước{placement === 'auto' ? '' : ` (chỉ xét ${ZONE[placement]})`}, không còn chỗ tốt hơn. Nên chọn cảng dỡ sớm hơn hoặc để tự động.</p>
        : <p className="mt-0.5 text-slate-600 dark:text-slate-300">{reason(next)}</p>}
    </div>
  );
}
