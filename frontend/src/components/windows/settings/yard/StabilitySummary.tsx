import type { ReactNode } from 'react';
import type { ImoGzCriterion, OpsResult, WeatherResult } from '../../../../types/ship';
import { CriteriaList } from '../../../math/CriteriaList';
import { PassBadge, SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-2"><dt><MathText>{label}</MathText></dt><dd className="font-semibold tabular-nums">{children}</dd></div>
);

/** Ổn định của tàu khi đang làm hàng: thông số chính, góc nghiêng do gió và tiêu chí GZ. */
export function StabilitySummary({ ops, weather, criteria }: { ops: OpsResult; weather: WeatherResult | null; criteria: ImoGzCriterion[] }) {
  return (
    <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <SectionTitle aside={weather && <PassBadge pass={weather.pass} labels={['Thời tiết đạt', 'Thời tiết chưa đạt']} />}>Ổn định khi làm hàng</SectionTitle>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <Fact label="GM"><Num value={ops.gm} unit="m" fixed /></Fact>
        <Fact label="Lượng chiếm nước"><Num value={ops.displacement} digits={0} unit="t" /></Fact>
        <Fact label="Mớn giữa"><Num value={(ops.draftStern + ops.draftBow) / 2} unit="m" fixed /></Fact>
        {weather && <>
          <Fact label="Áp suất gió"><Num value={weather.windPressure} digits={0} unit="Pa" /></Fact>
          <Fact label="φ₀ (nghiêng do gió)"><Num value={weather.phi0} digits={1} unit="°" fixed /></Fact>
          <Fact label="Giới hạn φ₀"><Num value={weather.phi0Limit} digits={1} unit="°" fixed /></Fact>
        </>}
      </dl>
      {criteria.length > 0 && <CriteriaList items={criteria} className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 text-[11px] dark:border-white/10" />}
    </section>
  );
}
