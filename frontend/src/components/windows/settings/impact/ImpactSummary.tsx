import type { ImpactResult } from '../../../../types/ship';
import { formatFixed, formatNumber } from '../../../../utils/math';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { Steady } from '../../../ui/Steady';

/** Câu báo két đổi khối lượng cùng thao tác, vd. khi nạp kịch bản; bỏ qua sai lệch làm tròn. */
const tankChange = (name: string, delta: number) =>
  Math.abs(delta) >= 0.05 && `${name} ${delta > 0 ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(delta), 1)} t.`;

/** Số container, khối lượng và trọng tâm của nhóm hàng vừa xếp hoặc dỡ. */
function CargoGroup({ verb, group }: { verb: string; group: ImpactResult['loaded'] }) {
  return (
    <>
      {verb} {group.count} container, <Num value={group.weight} digits={1} unit="t" /> <MathText>(z̄ =</MathText> <Num value={group.vcg} unit="m" fixed />
      <MathText>, x̄ =</MathText> <Num value={group.lcgFromAP} unit="m" fixed /><MathText>{', $\\bar y$ ='}</MathText> <Num value={group.tcg} unit="m" fixed />).{' '}
    </>
  );
}

/** Thao tác gần nhất: tên, nhóm hàng đã đổi và phần thay đổi của két, nước. */
export function ImpactSummary({ impact }: { impact: ImpactResult }) {
  const { before: b, after: a, loaded, discharged, shifted } = impact;
  const water = [
    tankChange('Nước dằn', a.ballastWeight - b.ballastWeight),
    tankChange('Nhiên liệu, dầu và nước ngọt', a.consumablesWeight - b.consumablesWeight),
    a.density !== b.density && `Tỷ trọng nước đổi từ ${formatFixed(b.density, 3)} thành ${formatFixed(a.density, 3)} t/m³.`,
  ].filter(Boolean);
  return (
    <Steady className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.05] px-3 py-2">
      <p className="text-[12px] uppercase tracking-wide text-slate-600 dark:text-slate-300">Thao tác gần nhất #{impact.opId}</p>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100"><MathText>{impact.label}</MathText></p>
      <p className="mt-1 text-[12px] text-slate-600 dark:text-slate-300">
        {loaded.count > 0 && <CargoGroup verb="Xếp thêm" group={loaded} />}
        {discharged.count > 0 && <CargoGroup verb="Dỡ" group={discharged} />}
        {shifted.count > 0 && <>Di chuyển {shifted.count} container, <Num value={shifted.weight} digits={1} unit="t" /> <MathText>(Δz =</MathText> <Num value={shifted.dz} unit="m" signed fixed /><MathText>, Δx =</MathText> <Num value={shifted.dx} unit="m" signed fixed /><MathText>, Δy =</MathText> <Num value={shifted.dy} unit="m" signed fixed />).</>}
        {loaded.count + discharged.count + shifted.count === 0 && 'Không có container nào thay đổi.'}
      </p>
      {water.length > 0 && (
        <p className="mt-1 text-[12px] text-slate-600 dark:text-slate-300">
          <MathText>{`${water.join(' ')} Tính cả hàng và két, Δ ${a.displacement >= b.displacement ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(a.displacement - b.displacement), 1)} t.`}</MathText>
        </p>
      )}
    </Steady>
  );
}
