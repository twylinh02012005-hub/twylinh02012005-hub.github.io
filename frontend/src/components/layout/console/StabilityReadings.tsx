import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import type { OpsResult } from '../../../types/ship';
import { formatFixed as fmt } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { Flash } from '../../ui/Flash';
import { Reading } from './Reading';

/** Thẻ Ổn định: GM và các trị số ổn định ban đầu. */
export function StabilityReadings({ ops }: { ops: OpsResult }) {
  const { gzCriteria, criteria, weather } = useCalmDossier();
  const unstable = isUnstable(ops.gm);
  const maxGz = gzCriteria.find((c) => c.id === 'gzmax');
  const angle = criteria.find((c) => c.id === 'phimax');
  return <>
    <div className="flex items-center gap-3">
      <strong className={'text-3xl tabular-nums ' + (unstable ? 'text-rose-700 dark:text-rose-400' : ops.gm >= 0.15 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400')}><Flash value={fmt(ops.gm)}><Num value={ops.gm} unit="m" fixed /></Flash></strong>
      <small className="flex-1"><MathText>GM đã hiệu chỉnh mặt thoáng</MathText></small>
    </div>
    <Reading name="KM ngang">{`${fmt(ops.kmt)} m`}</Reading>
    <Reading name="KG">{`${fmt(ops.kg)} m`}</Reading>
    <Reading name="Hiệu chỉnh mặt thoáng FSC"><span className="text-amber-700 dark:text-amber-400"><Num value={ops.fsc} unit="m" fixed /></span></Reading>
    <Reading name="GM chưa hiệu chỉnh">{`${fmt(ops.gmSolid)} m`}</Reading>
    <Reading name="Góc nghiêng cân bằng">{unstable ? <span className="text-rose-700 dark:text-rose-400">{UNSTABLE_LABEL}</span> : `${fmt(ops.heelDeg, 1)}°`}</Reading>
    <Reading name="Chu kỳ lắc ước tính">{!unstable && Number.isFinite(ops.rollPeriod) ? `${fmt(ops.rollPeriod, 1)} s` : '—'}</Reading>
    <Reading name="GZ lớn nhất">{maxGz && angle ? `${fmt(maxGz.value)} m ở ${fmt(angle.value, 1)}°` : '—'}</Reading>
    <Reading name="Hệ số $k$ giảm lắc (QCVN 21)">{weather ? fmt(weather.k, 3) : '—'}</Reading>
  </>;
}
