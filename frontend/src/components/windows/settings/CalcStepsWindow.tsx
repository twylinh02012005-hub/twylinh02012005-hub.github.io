import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useGzCurve } from '../../../hooks/useGzCurve';
import { momentTable } from '../../../services/momentTable';
import { FEEDER_BEAM as B, FEEDER_DEPTH, FEEDER_LPP as L } from '../../../services/shipConstants';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { GzStep } from './calc/GzStep';
import { HeelSteps } from './calc/HeelSteps';
import { HydroSteps } from './calc/HydroSteps';
import { LoadSteps } from './calc/LoadSteps';
import { MomentTable } from './calc/MomentTable';
import { StrengthStep } from './calc/StrengthStep';
import { WeatherStep } from './calc/WeatherStep';

/** Tab "Cách tính": từng bước từ trọng lượng đến kết luận, thay số theo trạng thái tải hiện tại. */
export function CalcStepsWindow() {
  const { ops, criteria, weather, strength } = useCalmDossier();
  const curve = useGzCurve();
  if (!ops) return <p className="text-xs text-slate-600 dark:text-slate-400">Đang tính trạng thái tải…</p>;
  const { rows, total } = momentTable(ops.items);

  return (
    <div className="max-w-[920px] text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
      <MomentTable rows={rows} total={total} />
      <ol className="mt-2 divide-y divide-slate-200 dark:divide-white/10">
        <LoadSteps ops={ops} total={total} />
        <HydroSteps ops={ops} />
        <HeelSteps ops={ops} curve={curve} />
        {curve && <GzStep ops={ops} curve={curve} criteria={criteria} />}
        {weather && <WeatherStep ops={ops} weather={weather} />}
        {strength?.governing && <StrengthStep governing={strength.governing} />}
      </ol>
      <p className="mt-2 border-t border-slate-200 pt-2 text-xs dark:border-white/10">
        Mô hình phục vụ giảng dạy: L = <Num value={L} digits={0} unit="m" fixed />, <MathText>$B =$</MathText> <Num value={B} digits={0} unit="m" fixed />, <MathText>$D =$</MathText> <Num value={FEEDER_DEPTH} digits={0} unit="m" fixed /><MathText>. Thủy tĩnh và KN tính trực tiếp từ
        hình dáng vỏ, không phải hồ sơ ổn định của tàu thật. KN tính với tàu cân bằng mũi lái. Giới hạn mômen là giá trị tham chiếu
        theo IACS UR S11, không thay Loading Manual.</MathText>
      </p>
    </div>
  );
}
