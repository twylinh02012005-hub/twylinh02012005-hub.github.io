import { lazy, type ComponentType } from 'react';
import type { WindowId } from '../../features/windows/windowCatalog';

/** Mã của mỗi cửa sổ chỉ được tải khi cửa sổ đó mở lần đầu. */
export const windowRegistry: Record<WindowId, ComponentType> = {
  appearance: lazy(() => import('./settings/AppearanceWindow').then((m) => ({ default: m.AppearanceWindow }))),
  pointCloud: lazy(() => import('./settings/PointCloudWindow').then((m) => ({ default: m.PointCloudWindow }))),
  algorithm: lazy(() => import('./settings/AlgorithmWindow').then((m) => ({ default: m.AlgorithmWindow }))),
  model: lazy(() => import('./settings/ModelWindow').then((m) => ({ default: m.ModelWindow }))),
  parameters: lazy(() => import('./settings/ParametersWindow').then((m) => ({ default: m.ParametersWindow }))),
  about: lazy(() => import('./settings/AboutWindow').then((m) => ({ default: m.AboutWindow }))),
  hydroTable: lazy(() => import('./settings/HydroTableWindow').then((m) => ({ default: m.HydroTableWindow }))),
  knCurve: lazy(() => import('./settings/KnCurveWindow').then((m) => ({ default: m.KnCurveWindow }))),
  generalArrangement: lazy(() => import('./settings/GeneralArrangementWindow').then((m) => ({ default: m.GeneralArrangementWindow }))),
  tankTable: lazy(() => import('./settings/TankTableWindow').then((m) => ({ default: m.TankTableWindow }))),
  stowagePlan: lazy(() => import('./settings/StowagePlanWindow').then((m) => ({ default: m.StowagePlanWindow }))),
  loadingStability: lazy(() => import('./settings/LoadingStabilityWindow').then((m) => ({ default: m.LoadingStabilityWindow }))),
  shipParticulars: lazy(() => import('./settings/ShipParticularsWindow').then((m) => ({ default: m.ShipParticularsWindow }))),
  hydroInterp: lazy(() => import('./settings/HydroTableInterpWindow').then((m) => ({ default: m.HydroTableInterpWindow }))),
  knTable: lazy(() => import('./settings/KnTableWindow').then((m) => ({ default: m.KnTableWindow }))),
  containerYard: lazy(() => import('./settings/ContainerYardWindow').then((m) => ({ default: m.ContainerYardWindow }))),
  bayPlan: lazy(() => import('./settings/BayPlanWindow').then((m) => ({ default: m.BayPlanWindow }))),
  autoStow: lazy(() => import('./settings/AutoStowWindow').then((m) => ({ default: m.AutoStowWindow }))),
  stabilityCalc: lazy(() => import('./settings/StabilityCalcWindow').then((m) => ({ default: m.StabilityCalcWindow }))),
  operationImpact: lazy(() => import('./settings/OperationImpactWindow').then((m) => ({ default: m.OperationImpactWindow }))),
  settingsHub: lazy(() => import('./settings/SettingsHubWindow').then((m) => ({ default: m.SettingsHubWindow }))),
  dossierHub: lazy(() => import('./settings/SettingsHubWindow').then((m) => ({ default: m.DossierHubWindow }))),
  report: lazy(() => import('./settings/ReportWindow').then((m) => ({ default: m.ReportWindow }))),
};
