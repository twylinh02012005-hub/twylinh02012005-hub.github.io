import { portsShown } from '../../../../services/cargoByPort';
import { containerColor, type CargoContainer } from '../../../../services/stowage';

/** Số container trên tàu và ý nghĩa màu. */
export function CargoLegend({ containers, aboard, colorBy, waiting, leaving }: { containers: readonly CargoContainer[]; aboard: string; colorBy: 'port' | 'weight'; waiting: number; leaving: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-600 dark:text-slate-300">
      <span className="font-semibold">Trên tàu: {aboard}</span>
      {colorBy === 'port'
        ? portsShown(containers).map(({ id, name, color }) => <span key={id} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: color }} />{name}</span>)
        : [4, 17, 30].map((weight) => <span key={weight} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: containerColor({ port: 'other', shade: 0, weight }, 'weight') }} />{weight} t</span>)}
      {waiting > 0 && <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm border border-dashed border-amber-600" />Chờ xếp: {waiting}</span>}
      {leaving > 0 && <span>Chờ dỡ: {leaving}</span>}
    </div>
  );
}
