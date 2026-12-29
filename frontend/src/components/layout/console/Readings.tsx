import type { ReadingsTab } from '../../../features/ui/uiSlice';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { DraftReadings } from './DraftReadings';
import { Fold } from './Fold';
import { SafetyReadings } from './SafetyReadings';
import { StabilityReadings } from './StabilityReadings';
import { WeightReadings } from './WeightReadings';
import './console.css';

const CARDS = [
  ['draft', 'Mớn nước', DraftReadings],
  ['stability', 'Ổn định', StabilityReadings],
  ['weight', 'Trọng lượng', WeightReadings],
] as const;

/** Bảng trạng thái tải bên phải. `tab`: chỉ hiện một nhóm, dùng trong bảng nổi. */
export function Readings({ tab, className = 'hidden lg:flex' }: { tab?: ReadingsTab; className?: string } = {}) {
  const { ops } = useCalmDossier();
  if (!ops) return <aside className={'console ' + className}>Đang tính trạng thái tải…</aside>;
  return (
    <aside aria-label="Trạng thái tải" className={'console readings ' + className}>
      {CARDS.filter(([id]) => !tab || id === tab).map(([id, title, Card]) => <Fold key={id} title={title} bare={!!tab}><Card ops={ops} /></Fold>)}
      {(!tab || tab === 'safety') && <SafetyReadings />}
    </aside>
  );
}
