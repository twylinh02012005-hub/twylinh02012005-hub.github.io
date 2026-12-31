import { ShipViewer } from '../components/three/ShipViewer';
import { ViewerBoundary } from '../components/three/ViewerBoundary';
import { BottomDock } from '../components/windows/BottomDock';
import { useAppSelector } from '../app/hooks';
import { selectDockWidth } from '../features/windows/windowsSlice';
import { useUi } from '../hooks/useUi';
import { useHatchShortcut } from '../hooks/useHatchShortcut';
import { useShipModel } from '../hooks/useShipModel';
import { useShortScreen } from '../hooks/useShortScreen';

/** Khung 3D hẹp hơn mức này thì để cửa sổ ghim nằm đè lên. */
const MIN_VIEWER = 320;

export function WorkspacePage() {
  const [maximized] = useUi('viewerMaximized');
  const beside = useAppSelector(selectDockWidth);
  const model = useShipModel();
  const short = useShortScreen();
  useHatchShortcut();

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Khung 3D luôn cao ít nhất 200px; màn hình thấp thì bảng dưới co lại. */}
      {/* Có cửa sổ ghim bên phải thì khung 3D thu lại phần còn trống, để tàu và cẩu không bị che. */}
      <div className="min-h-[200px] flex-1" style={beside ? { marginRight: `min(${beside}px, max(0px, 100% - ${MIN_VIEWER}px))` } : undefined}>
        <ViewerBoundary>
          <ShipViewer
            deckYAt={model.deckYAt}
            setLifted={model.setLifted}
            ship={model.ship}
            cloud={model.cloud}
            loading={model.status === 'loading'}
            error={model.error}
          />
        </ViewerBoundary>
      </div>
      {/* Điện thoại nằm ngang không đủ chỗ cho cả hai: bảng dưới mở bằng nút nổi trên khung 3D. */}
      {!maximized && !short && <BottomDock />}
    </div>
  );
}
