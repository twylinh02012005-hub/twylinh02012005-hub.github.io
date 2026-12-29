import { useAppDispatch } from '../../app/hooks';
import { setCraneSpeed } from '../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../hooks/useCalmStowage';

/** Cẩu có chạy khi bấm ô để dỡ không, và đang làm tới đâu. */
export function CraneNote() {
  const dispatch = useAppDispatch();
  const { speed, lift } = useCalmStowage();
  if (!speed) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-[12px] text-amber-700 dark:text-amber-400">
        Đang ở Tức thời nên cẩu không chạy.
        <button type="button" onClick={() => dispatch(setCraneSpeed(5))} className="fx-press rounded-md border border-current px-2 py-1 font-semibold">Cho cẩu chạy 5×</button>
      </p>
    );
  }
  return (
    <p className="text-[12px] text-slate-600 dark:text-slate-300">
      {lift?.kind === 'discharge'
        ? `Cẩu đang dỡ ${lift.done.length}/${lift.total} container.`
        : 'Bấm liên tiếp nhiều ô thì cẩu gắp lần lượt từng container.'}
    </p>
  );
}
