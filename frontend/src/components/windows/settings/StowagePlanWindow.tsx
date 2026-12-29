import { useCallback } from 'react';
import { useAppDispatch, useAppStore } from '../../../app/hooks';
import { planClick, setFocusedBay, setNewWeight } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../hooks/useUi';
import { randomCargoWeight } from '../../../services/stowage';
import { HatchSwitch } from './stowagePlan/HatchSwitch';
import { PlanControls } from './stowagePlan/PlanControls';
import { PlanGrid } from './stowagePlan/PlanGrid';
import { PortTotals } from './stowagePlan/PortTotals';
import { StackSection } from './stowagePlan/StackSection';

/** Câu hướng dẫn theo thao tác đang chọn. */
function planHint({ mode, hatchOpen, feet, moveSource }: Pick<ReturnType<typeof useCalmStowage>, 'mode' | 'hatchOpen' | 'feet' | 'moveSource'>): string {
  if (mode === 'remove') return 'Bấm vào ô để dỡ container trên cùng của chồng đó.';
  if (mode === 'move') return moveSource
    ? 'Đã chọn ô nguồn — bấm vào ô đích để chuyển container trên cùng sang.'
    : 'Bấm vào ô có hàng để chọn nguồn, sau đó bấm ô đích.';
  return hatchOpen
    ? 'Bấm vào ô để xếp container xuống hầm. Bay đã có hàng trên boong thì nắp đóng và hàng xếp tiếp lên boong.'
    : `Bấm vào ô trống hoặc chồng hàng để xếp container ${feet} ft lên boong.`;
}

export function StowagePlanWindow() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const stowage = useCalmStowage();
  const [bay, setBay] = useUi('stowagePlanBay');

  const showBay = useCallback((next: number) => { setBay(next); dispatch(setFocusedBay(next)); }, [dispatch, setBay]);
  // Đọc thao tác đang chọn lúc bấm, nhờ vậy ô không phải vẽ lại khi đổi thao tác.
  const pick = useCallback((nextBay: number, row: number) => {
    showBay(nextBay);
    const { mode, randomWeight } = store.getState().stowage;
    if (mode === 'add' && randomWeight) dispatch(setNewWeight(randomCargoWeight()));
    dispatch(planClick({ bay: nextBay, row }));
  }, [dispatch, showBay, store]);

  return (
    <div className="space-y-3">
      <HatchSwitch open={stowage.hatchOpen} />
      <PlanControls mode={stowage.mode} />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{planHint(stowage)}</p>
      <PlanGrid containers={stowage.containers} source={stowage.moveSource} onPick={pick} />
      <StackSection bay={bay} onPick={showBay} />
      <PortTotals containers={stowage.containers} />
    </div>
  );
}
