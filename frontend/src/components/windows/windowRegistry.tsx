import type { ComponentType } from 'react';
import type { WindowId } from '../../features/windows/windowCatalog';
import { AboutWindow } from './settings/AboutWindow';
import { AlgorithmWindow } from './settings/AlgorithmWindow';
import { AppearanceWindow } from './settings/AppearanceWindow';
import { GeneralArrangementWindow } from './settings/GeneralArrangementWindow';
import { HydroTableWindow } from './settings/HydroTableWindow';
import { KnCurveWindow } from './settings/KnCurveWindow';
import { LoadingStabilityWindow } from './settings/LoadingStabilityWindow';
import { ModelWindow } from './settings/ModelWindow';
import { ParametersWindow } from './settings/ParametersWindow';
import { PointCloudWindow } from './settings/PointCloudWindow';
import { StowagePlanWindow } from './settings/StowagePlanWindow';
import { TankTableWindow } from './settings/TankTableWindow';

export const windowRegistry: Record<WindowId, ComponentType> = {
  appearance: AppearanceWindow,
  pointCloud: PointCloudWindow,
  algorithm: AlgorithmWindow,
  model: ModelWindow,
  parameters: ParametersWindow,
  about: AboutWindow,
  hydroTable: HydroTableWindow,
  knCurve: KnCurveWindow,
  generalArrangement: GeneralArrangementWindow,
  tankTable: TankTableWindow,
  stowagePlan: StowagePlanWindow,
  loadingStability: LoadingStabilityWindow,
};
