import { lazy } from 'react';
import type { DockTab } from '../../../features/ui/uiSlice';
import { BayPanel } from '../bay/BayPanel';

// Mỗi tab chỉ tải mã khi được mở.
const CalcStepsWindow = lazy(() => import('../settings/CalcStepsWindow').then((m) => ({ default: m.CalcStepsWindow })));
const LongitudinalStrengthWindow = lazy(() => import('../settings/LongitudinalStrengthWindow').then((m) => ({ default: m.LongitudinalStrengthWindow })));
const OperationLogWindow = lazy(() => import('../settings/OperationLogWindow').then((m) => ({ default: m.OperationLogWindow })));
const StabilityCalcWindow = lazy(() => import('../settings/StabilityCalcWindow').then((m) => ({ default: m.StabilityCalcWindow })));
const TankTableWindow = lazy(() => import('../settings/TankTableWindow').then((m) => ({ default: m.TankTableWindow })));

/** Nội dung của tab đang chọn. `large`: bảng phủ cả cửa sổ; `floating`: trong khung nổi, hình và bảng xếp dọc. */
export function DockContent({ tab, large, floating, expanded, onResize }: {
  tab: DockTab; large: boolean; floating: boolean; expanded: boolean; onResize?: () => void;
}) {
  switch (tab) {
    case 'bay': return <BayPanel large={large} expanded={expanded} onResize={onResize} />;
    case 'gz': return <StabilityCalcWindow key="gz-view" initialTab="gz" stacked={floating} />;
    case 'weather': return <StabilityCalcWindow key="weather-view" initialTab="weather" stacked={floating} />;
    case 'strength': return <LongitudinalStrengthWindow stacked={floating} />;
    case 'tank': return <TankTableWindow />;
    case 'calc': return <CalcStepsWindow />;
    case 'log': return <OperationLogWindow />;
    case 'lesson': return <StabilityCalcWindow key="data-view" initialTab="weights" />;
  }
}
