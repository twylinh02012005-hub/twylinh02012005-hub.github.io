import { useAppDispatch } from '../../../app/hooks';
import { openWindow } from '../../../features/windows/windowsSlice';
import { useReadings } from '../../../hooks/useReadings';
import type { SafetyCheck } from '../../../services/safetyAssessment';
import type { ImoCriterion } from '../../../types/ship';
import { formatFixed as fmt } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { Details, LevelIcon, TodoIcon } from '../../ui/icons';
import { Steady } from '../../ui/Steady';
import { Fold } from './Fold';
import { Reading, Verdict } from './Reading';
import { StatusCard } from './StatusCard';

const CheckItem = ({ check }: { check: SafetyCheck }) => (
  <li className="flex gap-1.5 text-slate-900 dark:text-slate-100">{check.group === 'departure' && check.level === 'warn'
    ? <TodoIcon className="mt-px" /> : <LevelIcon level={check.level} className="mt-px" />}<span><MathText>{check.message}</MathText></span></li>
);

function Criterion({ criterion: { label, value, required, unit, pass } }: { criterion: ImoCriterion }) {
  const digits = unit === 'm·rad' ? 3 : unit === '°' ? 1 : 2;
  return (
    <div className="criterion">
      <Reading name={label}><Verdict pass={Number.isFinite(value) ? pass : undefined} /></Reading>
      <small><Num value={value} digits={digits} unit={unit} fixed /> <MathText>· Yêu cầu ≥</MathText> <Num value={required} digits={digits} unit={unit} fixed /></small>
    </div>
  );
}

/** Các thẻ Kiểm tra an toàn, tiêu chuẩn ổn định và tiêu chuẩn thời tiết. */
export function SafetyReadings() {
  const dispatch = useAppDispatch();
  const { ready, status, checks, notable, criteria, weather, whenDone, stale } = useReadings();
  const doneNote = whenDone && <small className="text-rose-700 dark:text-rose-300">Kết quả khi xếp xong phương án.</small>;
  return <>
    <Fold title="Kiểm tra an toàn">
      <Steady><StatusCard status={status} listed /></Steady>
      {stale && <small role="status">Đang tính lại theo hàng mới…</small>}
      <Steady><ul className="space-y-1 text-[12px]">
        {notable.map((c) => <CheckItem key={c.id} check={c} />)}
        {ready && notable.length === 0 && <li className="flex gap-1.5 text-emerald-700 dark:text-emerald-400"><LevelIcon level="pass" className="mt-px" /><span>Không có cảnh báo về trạng thái tải.</span></li>}
      </ul></Steady>
      <Details summary={`Tất cả ${checks.length} mục kiểm tra`}>
        <ul className="mt-1 space-y-1 text-[12px]">{checks.map((c) => <CheckItem key={c.id} check={c} />)}</ul>
      </Details>
    </Fold>
    <Fold title="Tiêu chuẩn ổn định · IMO 2.2">
      {doneNote}
      <Reading name="Số tiêu chí đạt">{criteria.length ? `${criteria.filter((c) => c.pass).length} / ${criteria.length}` : '—'}</Reading>
      {criteria.map((c) => <Criterion key={c.id} criterion={c} />)}
    </Fold>
    <Fold title="Tiêu chuẩn thời tiết · QCVN 21">
      {doneNote}
      <Reading name="Kết quả mô phỏng"><Verdict pass={weather?.pass} /></Reading>
      {weather && <>
        <Reading name="Áp suất gió">{`${fmt(weather.windPressure, 0)} N/m²`}</Reading>
        <Reading name="Diện tích hứng gió">{`${fmt(weather.windArea, 1)} m²`}</Reading>
        <Reading name="Hệ số $k$ giảm lắc">{fmt(weather.k, 3)}</Reading>
        <Reading name="Nghiêng do gió φ₀ / giới hạn">{`${fmt(weather.phi0, 1)}° / ${fmt(weather.phi0Limit, 1)}°`}</Reading>
        <Reading name="Góc lắc φ₁">{`${fmt(weather.phi1, 0)}°`}</Reading>
        <Reading name="Diện tích gió $a$">{`${fmt(weather.areaA, 3)} m·rad`}</Reading>
        <Reading name="Diện tích hồi phục $b$">{`${fmt(weather.areaB, 3)} m·rad`}</Reading>
        <small><MathText>Điều kiện đạt khi φ₀ không vượt giới hạn và b ≥ a.</MathText></small>
      </>}
    </Fold>
    <button onClick={() => dispatch(openWindow('loadingStability'))}>Xem chi tiết tính toán</button>
  </>;
}
