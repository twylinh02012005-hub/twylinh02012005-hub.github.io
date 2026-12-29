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
      <p className="text-[12px] text-slate-600 dark:text-slate-300">Hình cẩu và số đo lấy từ cẩu bờ trong mô hình 3D.</p>
    </div>
  );
}
