import {
  Activity,
  BarChart3,
  Boxes,
  Calculator,
  GitCompareArrows,
  Grid3x3,
  Wand2,
  Building2,
  Cylinder,
  DraftingCompass,
  LayoutGrid,
  LayoutList,
  Scale,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { useAppDispatch } from '../../app/hooks';
import type { WindowId } from '../../features/windows/windowCatalog';
import { openWindow } from '../../features/windows/windowsSlice';
import { Button } from '../ui';

type LinkItem = [WindowId, string, LucideIcon];

const dossierLinks: LinkItem[] = [
  ['hydroTable', 'Thủy tĩnh', Waves],
  ['knCurve', 'KN & GZ', Activity],
  ['generalArrangement', 'Bố trí chung', DraftingCompass],
  ['tankTable', 'Dung két', Cylinder],
  ['stowagePlan', 'Kế hoạch xếp dỡ', LayoutGrid],
  ['bayPlan', 'Mặt cắt bay', Grid3x3],
  ['autoStow', 'Xếp tự động & bài học', Wand2],
  ['stabilityCalc', 'Bảng tính ổn định', Calculator],
  ['operationImpact', 'Ảnh hưởng thao tác', GitCompareArrows],
  ['loadingStability', 'Ổn định xếp dỡ', Scale],
  ['shipParticulars', 'Thông số tàu', Building2],
  ['hydroInterp', 'Thủy tĩnh nội suy', BarChart3],
  ['knTable', 'Bảng KN', LayoutList],
  ['containerYard', 'Bãi chứa và cẩu bờ', Boxes],
];

/** Nút mở các cửa sổ hồ sơ tàu. */
export function DossierLinks() {
  const dispatch = useAppDispatch();
  return (
    <div className="grid grid-cols-2 gap-2">
      {dossierLinks.map(([id, label, Icon]) => (
        <Button key={id} variant="outline" size="sm" className="!h-auto min-h-8 py-1 leading-tight" onClick={() => dispatch(openWindow(id))}>
          <Icon className="size-3.5 shrink-0" />
          {label}
        </Button>
      ))}
    </div>
  );
}
