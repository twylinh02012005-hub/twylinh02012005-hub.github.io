import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { formatNumber } from '../../../utils/math';

export function OperationLogWindow() {
  const log = useAppSelector(selectDossier).impactLog;
  if (!log.length) {
    return <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có thao tác nào được ghi nhận.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Mỗi dòng ghi trạng thái trước và sau thao tác: Δ, mớn, GM, góc nghiêng.
      </p>
      <ul className="divide-y divide-slate-200 dark:divide-white/10">
        {log.map((item) => (
          <li key={item.opId} className="grid grid-cols-[auto_1fr_auto] gap-3 py-2 text-[11px]">
            <span className="font-mono text-slate-400">#{item.opId}</span>
            <div>
              <p className="font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
              <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                Δ {formatNumber(item.before.displacement, 0)} → {formatNumber(item.after.displacement, 0)} t ·
                T {formatNumber(item.before.draftMid, 2)} → {formatNumber(item.after.draftMid, 2)} m ·
                GM {formatNumber(item.before.gm, 2)} → {formatNumber(item.after.gm, 2)} m
              </p>
            </div>
            <span className="font-mono text-slate-400">
              φ {formatNumber(item.after.heelDeg, 1)}°
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
