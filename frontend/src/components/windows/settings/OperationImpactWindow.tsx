import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { ImpactFormulas } from './impact/ImpactFormulas';
import { ImpactLog } from './impact/ImpactLog';
import { ImpactSummary } from './impact/ImpactSummary';
import { ImpactTable } from './impact/ImpactTable';

export function OperationImpactWindow() {
  const { impact, impactLog } = useCalmDossier();
  return (
    <div className="space-y-3">
      {impact ? (
        <>
          <ImpactSummary impact={impact} />
          <ImpactTable impact={impact} />
          <ImpactFormulas impact={impact} />
        </>
      ) : (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Chưa có thao tác nào. Hãy xếp, dỡ hoặc di chuyển container (Sơ đồ xếp dỡ, Mặt cắt bay) hoặc dỡ hàng tại cảng — cửa
          sổ này sẽ cho thấy các thông số ổn định thay đổi ra sao và vì sao.
        </p>
      )}
      <ImpactLog entries={impactLog} />
    </div>
  );
}
