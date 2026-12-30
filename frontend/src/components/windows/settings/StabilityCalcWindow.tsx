import type { CalcTab } from '../../../features/ui/uiSlice';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useGzCurve } from '../../../hooks/useGzCurve';
import { useUi } from '../../../hooks/useUi';
import { MathText } from '../../math/MathText';
import { SegmentedControl } from '../../ui';
import { WeightsTab } from './stability/WeightsTab';
import { DraftTab } from './stability/DraftTab';
import { InitialTab } from './stability/InitialTab';
import { GzTab } from './stability/GzTab';
import { WeatherTab } from './stability/WeatherTab';
import { SmallTab } from './stability/SmallTab';

/** `stacked`: trong popup, bảng tiêu chí GZ và thời tiết nằm dưới đồ thị. */
export function StabilityCalcWindow({ initialTab = 'weights', stacked = false }: { initialTab?: CalcTab; stacked?: boolean } = {}) {
  const { ops } = useCalmDossier();
  const [calcTab, setTab] = useUi('calcTab');
  const showSubtabs = initialTab === 'weights';
  const tab = showSubtabs ? calcTab : initialTab;

  const curve = useGzCurve();

  if (!ops) {
    return <p className="text-xs text-slate-600 dark:text-slate-400">Chưa có trạng thái xếp hàng để tính.</p>;
  }

  return (
    <div className="space-y-3">
      {showSubtabs && <SegmentedControl<CalcTab>
        value={tab}
        options={[
          { value: 'weights', label: '1. Trọng tâm' },
          { value: 'draft', label: '2. Mớn & chúi' },
          { value: 'initial', label: '3. GM & lắc' },
          { value: 'gz', label: '4. GZ & IMO' },
          { value: 'weather', label: '5. Thời tiết' },
          { value: 'small', label: '6. Góc nhỏ' },
        ]}
        onChange={setTab}
      />}
      {tab === 'weights' && <WeightsTab ops={ops} />}
      {tab === 'draft' && <DraftTab ops={ops} />}
      {tab === 'initial' && <InitialTab ops={ops} />}
      {tab === 'gz' && curve && <GzTab ops={ops} curve={curve} stacked={stacked} />}
      {tab === 'weather' && curve && <WeatherTab curve={curve} stacked={stacked} />}
      {tab === 'small' && curve && <SmallTab ops={ops} />}
      {(tab === 'gz' || tab === 'weather' || tab === 'small') && !curve && (
        <p className="text-xs text-slate-600 dark:text-slate-400"><MathText>Đang tính đường cong KN…</MathText></p>
      )}
    </div>
  );
}
