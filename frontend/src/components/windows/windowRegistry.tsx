import type { ComponentType } from 'react';
import type { WindowId } from '../../features/windows/windowCatalog';
import { AboutWindow } from './settings/AboutWindow';
import { AlgorithmWindow } from './settings/AlgorithmWindow';
import { AppearanceWindow } from './settings/AppearanceWindow';
import { GeneralArrangementWindow } from './settings/GeneralArrangementWindow';
import { HydroTableInterpWindow } from './settings/HydroTableInterpWindow';
import { HydroTableWindow } from './settings/HydroTableWindow';
import { KnCurveWindow } from './settings/KnCurveWindow';
import { KnTableWindow } from './settings/KnTableWindow';
import { LoadingStabilityWindow } from './settings/LoadingStabilityWindow';
import { ModelWindow } from './settings/ModelWindow';
import { ParametersWindow } from './settings/ParametersWindow';
import { PointCloudWindow } from './settings/PointCloudWindow';
import { ShipParticularsWindow } from './settings/ShipParticularsWindow';
import { StowagePlanWindow } from './settings/StowagePlanWindow';
import { TankTableWindow } from './settings/TankTableWindow';
import { ContainerYardWindow } from './settings/ContainerYardWindow';
import { DossierHubWindow, SettingsHubWindow } from './settings/SettingsHubWindow';
import { AutoStowWindow } from './settings/AutoStowWindow';
import { BayPlanWindow } from './settings/BayPlanWindow';
import { OperationImpactWindow } from './settings/OperationImpactWindow';
import { StabilityCalcWindow } from './settings/StabilityCalcWindow';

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
  shipParticulars: ShipParticularsWindow,
  hydroInterp: HydroTableInterpWindow,
  knTable: KnTableWindow,
  containerYard: ContainerYardWindow,
  bayPlan: BayPlanWindow,
  autoStow: AutoStowWindow,
  stabilityCalc: StabilityCalcWindow,
  operationImpact: OperationImpactWindow,
  settingsHub: SettingsHubWindow,
  dossierHub: DossierHubWindow,
};
