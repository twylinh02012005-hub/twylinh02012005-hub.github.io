import { ShipViewer } from '../components/three/ShipViewer';
import { ViewerBoundary } from '../components/three/ViewerBoundary';
import { BottomDock } from '../components/windows/BottomDock';
import { useAppSelector } from '../app/hooks';
import { selectDockWidth } from '../features/windows/windowsSlice';
import { useUi } from '../hooks/useUi';
import { useHatchShortcut } from '../hooks/useHatchShortcut';
import { useShipModel } from '../hooks/useShipModel';

/** Khung 3D hẹp hơn mức này thì để cửa sổ ghim nằm đè lên. */
const MIN_VIEWER = 320;

export function WorkspacePage() {
  const [maximized] = useUi('viewerMaximized');
  const beside = useAppSelector(selectDockWidth);
  const model = useShipModel();
  useHatchShortcut();

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Có cửa sổ ghim bên phải thì khung 3D thu lại phần còn trống, để tàu và cẩu không bị che. */}
      <div className="min-h-0 flex-1" style={beside ? { marginRight: `min(${beside}px, max(0px, 100% - ${MIN_VIEWER}px))` } : undefined}>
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
      {!maximized && <BottomDock />}
    </div>
  );
}
