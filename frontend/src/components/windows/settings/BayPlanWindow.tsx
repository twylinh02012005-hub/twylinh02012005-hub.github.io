import clsx from 'clsx';
import { useAppDispatch } from '../../../app/hooks';
import { isContainerAccessible, setFocusedBay } from '../../../features/stowage/stowageSlice';
import type { UiState } from '../../../features/ui/uiSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../hooks/useUi';
import { bayCode, positionCodeSpaced } from '../../../services/autoStow';
import { portsShown } from '../../../services/cargoByPort';
import { BAY_CENTERS, type CargoContainer } from '../../../services/stowage';
import { MathText } from '../../math/MathText';
import { Button } from '../../ui';
import { PortDot } from '../../ui/PortDot';
import { BayCard } from './bayPlan/BayCard';
import { BayPlanControls } from './bayPlan/BayPlanControls';
import { SelectedCargo } from './bayPlan/SelectedCargo';

/** Bay từ mũi (02) đến lái (30). */
const BOW_TO_STERN = BAY_CENTERS.map((_, bay) => bay).reverse();

function bayHint(click: UiState['bayPlanClick'], selected: CargoContainer | null): string {
  if (click === 'load') return 'Bấm vào ô trống ngay trên đỉnh chồng để xếp container mới (theo cảng và khối lượng chọn bên trên).';
  if (click === 'select') return 'Bấm vào container để xem vị trí Bay–Row–Tier, trọng tâm và thao tác dỡ/di chuyển.';
  return selected
    ? `Đang di chuyển ${positionCodeSpaced(selected)} — bấm ô trống trên đỉnh chồng cùng vùng (${selected.zone === 'deck' ? 'boong' : 'hầm'}).`
    : 'Chọn một container trước khi di chuyển.';
}

export function BayPlanWindow() {
  const dispatch = useAppDispatch();
  const stowage = useCalmStowage();
  const { containers, selectedId } = stowage;
  const [labels] = useUi('bayPlanLabels');
  const [click, setClick] = useUi('bayPlanClick');
  const [focus, setFocus] = useUi('bayPlanBay');
  const selected = containers.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="space-y-3">
      <BayPlanControls />
      <p className="text-[12px] text-slate-600 dark:text-slate-300"><MathText>{bayHint(click, selected)}</MathText></p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="outline" size="sm" active={focus === 'all'} onClick={() => setFocus('all')}>Tất cả bay</Button>
        {BOW_TO_STERN.map((bay) => (
          <Button key={bay} variant="outline" size="sm" active={focus === bay} onClick={() => { setFocus(bay); dispatch(setFocusedBay(bay)); }}>{bayCode(bay)}</Button>
        ))}
      </div>

      <div className={clsx('grid gap-2', focus === 'all' ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))]' : 'grid-cols-1')}>
        {(focus === 'all' ? BOW_TO_STERN : [focus]).map((bay) => (
          <BayCard key={bay} bay={bay} containers={containers} mode={click === 'load' ? 'add' : click} labels={labels} />
        ))}
      </div>

      {selected && (
        <SelectedCargo item={selected} accessible={isContainerAccessible(stowage, selected)} moving={click === 'move'} onMove={() => setClick('move')} />
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-600 dark:text-slate-300">
        {portsShown(containers).map((port) => <span key={port.id} className="inline-flex items-center gap-1.5"><PortDot color={port.color} />{port.name}</span>)}
        <span className="ml-auto">Mã vị trí BBRRTT (ISO 9711): BB bay · RR hàng · TT tầng. Nhìn từ lái về mũi.</span>
      </div>
    </div>
  );
}
