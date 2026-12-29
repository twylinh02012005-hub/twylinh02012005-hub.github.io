import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { Crane } from '../../ui/Crane';
import { CargoSummary } from './yard/CargoSummary';
import { CraneFacts } from './yard/CraneFacts';
import { StabilitySummary } from './yard/StabilitySummary';

export function ContainerYardWindow() {
  const { ops, weather, gzCriteria } = useCalmDossier();
  const { containers } = useCalmStowage();
  return (
    <div className="space-y-3">
      <Crane />
      <CraneFacts />
      <CargoSummary containers={containers} />
      {ops && <StabilitySummary ops={ops} weather={weather} criteria={gzCriteria} />}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Hình cẩu và số đo lấy từ cẩu bờ trong mô hình 3D.</p>
    </div>
  );
}
