import type { ReactNode } from 'react';
import { useAppDispatch } from '../../../../app/hooks';
import { openWindow } from '../../../../features/windows/windowsSlice';
import { useCalmDossier } from '../../../../hooks/useCalmStowage';
import type { PortCargo } from '../../../../services/cargoByPort';
import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import type { OpsResult } from '../../../../types/ship';
import { PassBadge, SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { Button } from '../../../ui';
import { PortDot } from '../../../ui/PortDot';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div><dt className="text-slate-600 dark:text-slate-300"><MathText>{label}</MathText></dt><dd>{children}</dd></div>
);

function LoadFacts({ ops }: { ops: OpsResult }) {
  return (
    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] tabular-nums text-slate-600 sm:grid-cols-5 dark:text-slate-300">
      <Fact label="Δ"><Num value={ops.displacement} digits={0} unit="t" /></Fact>
      <Fact label="T_A / T_F (m)"><Num value={ops.draftStern} fixed /> / <Num value={ops.draftBow} fixed /></Fact>
      <Fact label="KG / FSC (m)"><Num value={ops.kg} fixed /> / <Num value={ops.fsc} fixed /></Fact>
      <Fact label="GM₀"><Num value={ops.gm} unit="m" fixed /></Fact>
      <Fact label="Nghiêng">{isUnstable(ops.gm) ? UNSTABLE_LABEL : <Num value={ops.heelDeg} digits={1} unit="°" fixed />}</Fact>
    </dl>
  );
}

/** Hàng đang có theo cảng, thông số chính và hai kết luận ổn định. */
export function CurrentLoad({ ports }: { ports: PortCargo[] }) {
  const dispatch = useAppDispatch();
  const { ops, criteria, weather } = useCalmDossier();
  return (
    <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <SectionTitle aside={ops && (
        <span className="flex flex-wrap gap-1.5">
          <PassBadge pass={criteria.length > 0 && criteria.every((c) => c.pass)} labels={['IMO 2.2 đạt', 'IMO 2.2 chưa đạt']} />
          {weather && <PassBadge pass={weather.pass} labels={['Thời tiết đạt', 'Thời tiết chưa đạt']} />}
        </span>
      )}>
        Trạng thái hiện tại
      </SectionTitle>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        {ports.filter((p) => p.count > 0).map((port) => (
          <span key={port.id} className="inline-flex items-center gap-1.5">
            <PortDot color={port.color} />
            <span>{port.name}: <b className="tabular-nums">{port.count}</b> container · <Num value={port.tonnes} digits={0} unit="t" /></span>
          </span>
        ))}
      </div>
      {ops && <LoadFacts ops={ops} />}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('stabilityCalc'))}>Bảng tính ổn định</Button>
        <Button variant="outline" size="sm" onClick={() => dispatch(openWindow('operationImpact'))}>Ảnh hưởng thao tác</Button>
      </div>
    </section>
  );
}
