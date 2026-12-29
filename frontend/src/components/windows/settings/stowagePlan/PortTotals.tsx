import { useMemo } from 'react';
import { cargoByPort } from '../../../../services/cargoByPort';
import { ROUTE } from '../../../../services/route';
import type { CargoContainer } from '../../../../services/stowage';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { PortDot } from '../../../ui/PortDot';

/** Số TEU và số tấn theo cảng dỡ, kèm thứ tự ghé cảng. */
export function PortTotals({ containers }: { containers: CargoContainer[] }) {
  const ports = useMemo(() => cargoByPort(containers), [containers]);
  return (
    <div className="space-y-1.5 text-[12px]">
      <div className="flex flex-wrap items-center gap-1.5">
        {ports.map((port) => (
          <span key={port.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2 py-1 dark:border-white/10">
            <PortDot color={port.color} />
            <span className="font-medium text-slate-700 dark:text-slate-200">{port.dischargeOrder < 99 ? `${port.dischargeOrder}. ` : ''}{port.name}</span>
            <span className="tabular-nums text-slate-600 dark:text-slate-300">{port.teu} TEU · <Num value={port.tonnes} digits={0} unit="t" /></span>
          </span>
        ))}
      </div>
      <p className="text-slate-600 dark:text-slate-300">
        <MathText>{`Thứ tự dỡ: ${ROUTE}.`}</MathText> Ô ghi số tầng (H hầm, D boong) và tổng khối lượng của chồng.
      </p>
    </div>
  );
}
