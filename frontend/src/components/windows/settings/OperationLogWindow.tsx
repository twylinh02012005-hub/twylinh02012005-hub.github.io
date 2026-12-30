import { useAppDispatch } from '../../../app/hooks';
import { clearImpactLog } from '../../../features/dossier/dossierSlice';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { OperationLog } from '../../cargo/OperationLog';
import { Button } from '../../ui';

export function OperationLogWindow() {
  const dispatch = useAppDispatch();
  const log = useCalmDossier().impactLog;
  const { lift } = useCalmStowage();
  if (!log.length) {
    return <p className="text-[13px] text-slate-600 dark:text-slate-300">Chưa có thao tác nào được ghi nhận.</p>;
  }
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] text-slate-600 dark:text-slate-300">
          {log.length} thao tác, mới nhất ở trên. Chữ đậm là trạng thái sau thao tác; dòng dưới là trước thao tác, trong ngoặc là mức thay đổi.
        </p>
        <Button variant="ghost" size="sm" className="shrink-0 whitespace-nowrap" onClick={() => dispatch(clearImpactLog())}>Xoá nhật ký</Button>
      </div>
      {lift && (
        <p className="text-[13px] font-medium text-cyan-700 dark:text-cyan-300">
          Cẩu đang {lift.kind === 'discharge' ? 'dỡ' : 'xếp'} {lift.done.length}/{lift.total} container. Dòng mới nhất ghi kết quả khi cẩu làm xong.
        </p>
      )}
      <OperationLog entries={log} />
    </div>
  );
}
