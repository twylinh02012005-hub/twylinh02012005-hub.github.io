import type { BayAction } from '../../features/stowage/bayClick';
import { useBayDiagram } from '../../hooks/useBayDiagram';
import type { BayLabels } from './bay/BayCell';
import { BayNotes } from './bay/BayNotes';
import { BaySection } from './bay/BaySection';

interface Props {
  bay: number;
  mode?: BayAction;
  labels?: BayLabels;
  compact?: boolean;
  /** Bảng đang phủ cả cửa sổ: cho sơ đồ lớn theo khung. */
  large?: boolean;
}

/** Sơ đồ mặt cắt một bay: nửa phía mũi, nửa phía lái và ghi chú. */
export function BayDiagram({ bay, mode, labels = 'weight', compact, large }: Props) {
  const view = useBayDiagram(bay, mode, compact);
  // Ghi chú nằm dưới sơ đồ, chú giải xếp một hàng ngang. Bảng thấp mà rộng thì để bên phải cho sơ đồ khỏi bị thu nhỏ.
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3 [--notes-h:84px] [--notes-w:0px] [@container_(max-height:340px)_and_(min-width:900px)]:[--notes-h:0px] [@container_(max-height:340px)_and_(min-width:900px)]:[--notes-w:300px]">
      <BaySection bay={bay} half="bow" view={view} labels={labels} compact={compact} large={large} />
      <BaySection bay={bay} half="stern" view={view} labels={labels} compact={compact} large={large} />
      {!compact && <BayNotes bay={bay} view={view} />}
    </div>
  );
}
