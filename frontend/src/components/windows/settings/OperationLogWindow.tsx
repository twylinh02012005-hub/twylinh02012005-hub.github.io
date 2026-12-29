import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import type { StateSnapshot } from '../../../features/dossier/dossierSlice';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { formatNumber } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';
import { ArrowInText } from '../../ui/icons';

/** Mớn giữa tàu, cùng số với thẻ Mớn giữa ở bảng Trạng thái tải. */
const midDraft = ({ draftStern, draftBow }: StateSnapshot) => (draftStern + draftBow) / 2;
const heel = ({ gm, heelDeg }: StateSnapshot) =>
  (isUnstable(gm) ? UNSTABLE_LABEL.toLowerCase() : `${formatNumber(Math.abs(heelDeg) < 0.05 ? 0 : heelDeg, 1)}°`);

export function OperationLogWindow() {
  const log = useCalmDossier().impactLog;
  const { lift } = useCalmStowage();
  if (!log.length) {
    return <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có thao tác nào được ghi nhận.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        <MathText>Mỗi dòng ghi trạng thái trước → sau thao tác: Δ, mớn giữa tàu, GM, góc nghiêng φ.</MathText>
      </p>
      {lift && (
        <p className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
          Cẩu đang {lift.kind === 'discharge' ? 'dỡ' : 'xếp'} {lift.done.length}/{lift.total} container. Dòng mới nhất ghi kết quả khi cẩu làm xong.
        </p>
      )}
      <ul className="divide-y divide-slate-200 dark:divide-white/10">
        {log.map(({ opId, label, before, after }) => (
          <li key={opId} className="grid grid-cols-[auto_1fr] gap-3 py-2 text-[11px]">
            <span className="tabular-nums text-slate-400">#{opId}</span>
            <div>
              <p className="font-medium text-slate-700 dark:text-slate-200"><MathText>{label}</MathText></p>
              <p className="mt-0.5 tabular-nums text-slate-500 dark:text-slate-400">
                <MathText>Δ</MathText> <Num value={before.displacement} digits={0} /> <ArrowInText /> <Num value={after.displacement} digits={0} unit="t" /> ·{' '}
                Mớn giữa <Num value={midDraft(before)} fixed /> <ArrowInText /> <Num value={midDraft(after)} unit="m" fixed /> ·{' '}
                <MathText>GM</MathText> <Num value={before.gm} fixed /> <ArrowInText /> <Num value={after.gm} unit="m" fixed /> ·{' '}
                <MathText>{`φ ${heel(before)} → ${heel(after)}`}</MathText>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
