import { ShipViewer } from '../components/three/ShipViewer';
import { ViewerBoundary } from '../components/three/ViewerBoundary';
import { BottomDock } from '../components/windows/BottomDock';
import { useUi } from '../features/ui/uiSlice';
import { useHatchShortcut } from '../hooks/useHatchShortcut';
import { useShipModel } from '../hooks/useShipModel';

export function WorkspacePage() {
  const [maximized] = useUi('viewerMaximized');
  const model = useShipModel();
  useHatchShortcut();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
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
