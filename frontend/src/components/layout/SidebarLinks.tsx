import {
  Activity,
  BarChart3,
  Boxes,
  Calculator,
  GitCompareArrows,
  Grid3x3,
  Wand2,
  Building2,
  Cloud,
  Cylinder,
  DraftingCompass,
  Info,
  Layers,
  LayoutGrid,
  LayoutList,
  Scale,
  Settings2,
  Sigma,
  Waves,
} from 'lucide-react';
import { useAppDispatch } from '../../app/hooks';
import type { WindowId } from '../../features/windows/windowCatalog';
import { openWindow } from '../../features/windows/windowsSlice';
import { Button } from '../ui';

type LinkItem = [WindowId, string, typeof Info];

const settingsLinks: LinkItem[] = [
  ['appearance', 'Giao diện', Settings2],
  ['pointCloud', 'Đám mây', Cloud],
  ['algorithm', 'Thuật toán', Sigma],
  ['model', 'Mô hình', Layers],
];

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

function LinkGrid({ items }: { items: LinkItem[] }) {
  const dispatch = useAppDispatch();
  return (
    <>
      {items.map(([id, label, Icon]) => (
        <Button key={id} variant="outline" size="sm" className="!h-auto min-h-8 py-1 leading-tight" onClick={() => dispatch(openWindow(id))}>
          <Icon className="size-3.5 shrink-0" />
          {label}
        </Button>
      ))}
    </>
  );
}

/** Nút mở các cửa sổ cài đặt: dùng trong card “Cài đặt” và cửa sổ popup tương ứng. */
export function SettingsLinks() {
  const dispatch = useAppDispatch();
  return (
    <div className="grid grid-cols-2 gap-2">
      <LinkGrid items={settingsLinks} />
      <Button
        variant="ghost"
        size="sm"
        className="col-span-2"
        onClick={() => dispatch(openWindow('about'))}
      >
        <Info className="size-3.5" />
        Giới thiệu & công thức
      </Button>
    </div>
  );
}

/** Nút mở các cửa sổ hồ sơ tàu: dùng trong card “Hồ sơ tàu” và cửa sổ popup tương ứng. */
export function DossierLinks() {
  return (
    <div className="grid grid-cols-2 gap-2">
      <LinkGrid items={dossierLinks} />
    </div>
  );
}
