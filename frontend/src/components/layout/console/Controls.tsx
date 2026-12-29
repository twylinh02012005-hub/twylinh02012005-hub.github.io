import type { ComponentType } from 'react';
import type { ControlsTab } from '../../../features/ui/uiSlice';
import { CraneControls } from './CraneControls';
import { Fold } from './Fold';
import { OperationControls } from './OperationControls';
import { ScenarioControls } from './ScenarioControls';
import { WaterControls } from './WaterControls';
import './console.css';

const CARDS: [ControlsTab, string, ComponentType][] = [
  ['ops', 'Thao tác', OperationControls],
  ['scenario', 'Kịch bản', ScenarioControls],
  ['crane', 'Tốc độ cần cẩu', CraneControls],
  ['water', 'Vùng nước tại cảng', WaterControls],
];

/** Bảng điều khiển bên trái. `tab`: chỉ hiện một thẻ, dùng trong bảng nổi. */
export function Controls({ tab, className = '' }: { tab?: ControlsTab; className?: string } = {}) {
  return (
    <aside aria-label="Bảng điều khiển" className={'console ' + className}>
      {CARDS.filter(([id]) => !tab || id === tab).map(([id, title, Card]) => <Fold key={id} title={title} bare={!!tab}><Card /></Fold>)}
    </aside>
  );
}
