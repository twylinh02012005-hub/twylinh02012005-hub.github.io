import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { formatNumber } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function OperationLogWindow() {
  const log = useCalmDossier().impactLog;
  if (!log.length) {
    return <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có thao tác nào được ghi nhận.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        <MathText>Mỗi dòng ghi trạng thái trước và sau thao tác: Δ, mớn, GM, góc nghiêng.</MathText>
      </p>
      <ul className="divide-y divide-slate-200 dark:divide-white/10">
        {log.map((item) => (
          <li key={item.opId} className="grid grid-cols-[auto_1fr_auto] gap-3 py-2 text-[11px]">
            <span className="tabular-nums text-slate-400">#{item.opId}</span>
            <div>
              <p className="font-medium text-slate-700 dark:text-slate-200"><MathText>{item.label}</MathText></p>
              <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                <MathText>Δ</MathText> <Num value={item.before.displacement} digits={0} /> → <Num value={item.after.displacement} digits={0} unit="t" /> ·{' '}
                <MathText>$T$</MathText> <Num value={item.before.draftMid} /> → <Num value={item.after.draftMid} unit="m" /> <MathText>·
                GM</MathText> <Num value={item.before.gm} /> → <Num value={item.after.gm} unit="m" />
              </p>
            </div>
            <span className="tabular-nums text-slate-400">
              {isUnstable(item.after.gm) ? UNSTABLE_LABEL : <MathText>{`φ ${formatNumber(item.after.heelDeg, 1)}°`}</MathText>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
