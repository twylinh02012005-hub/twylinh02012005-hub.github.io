import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type {
  HydrostaticRow,
  ImoCriterion,
  ImoGzCriterion,
  ImpactResult,
  KnPoint,
  OpsResult,
  QcvnWeatherResult,
  SmallAngleRow,
  WeatherResult,
} from '../../types/ship';

/** Tóm tắt thông số một trạng thái để lưu trong nhật ký thao tác. */
export interface StateSnapshot {
  displacement: number;
  draftMid: number;
  draftStern: number;
  draftBow: number;
  trimByStern: number;
  kg: number;
  fsc: number;
  gm: number;
  heelDeg: number;
  rollPeriod: number;
}

export interface ImpactLogEntry {
  opId: number;
  label: string;
  before: StateSnapshot;
  after: StateSnapshot;
}

export interface DossierState {
  clearance: number | null;
  rows: HydrostaticRow[];
  kn: KnPoint[];
  draft: number;
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  qcvnWeather: QcvnWeatherResult | null;
  gzCriteria: ImoGzCriterion[];
  cargoKn: KnPoint[];
  smallAngle: SmallAngleRow[];
  impact: ImpactResult | null;
  impactLog: ImpactLogEntry[];
}

const initialState: DossierState = {
  clearance: null,
  rows: [],
  kn: [],
  draft: 0,
  ops: null,
  criteria: [],
  weather: null,
  qcvnWeather: null,
  gzCriteria: [],
  cargoKn: [],
  smallAngle: [],
  impact: null,
  impactLog: [],
};

export function snapshotOf(ops: OpsResult): StateSnapshot {
  return {
    displacement: ops.displacement,
    draftMid: ops.draftMid,
    draftStern: ops.draftStern,
    draftBow: ops.draftBow,
    trimByStern: ops.trimByStern,
    kg: ops.kg,
    fsc: ops.fsc,
    gm: ops.gm,
    heelDeg: ops.heelDeg,
    rollPeriod: ops.rollPeriod,
  };
}

const dossierSlice = createSlice({
  name: 'dossier',
  initialState,
  reducers: {
    setDossier(state, action: PayloadAction<Omit<DossierState, 'impactLog'>>) {
      Object.assign(state, action.payload);
    },
    /** Ghi kết quả "trước → sau" của thao tác vào nhật ký (mỗi opId một lần). */
    logImpact(state, action: PayloadAction<ImpactResult>) {
      const impact = action.payload;
      const index = state.impactLog.findIndex((entry) => entry.opId === impact.opId);
      const entry: ImpactLogEntry = {
        opId: impact.opId,
        label: impact.label,
        before: snapshotOf(impact.before),
        after: snapshotOf(impact.after),
      };
      if (index >= 0) state.impactLog[index] = entry;
      else state.impactLog = [entry, ...state.impactLog].slice(0, 40);
    },
    clearImpactLog(state) {
      state.impactLog = [];
    },
    resetDossier(state) {
      return { ...initialState, impactLog: state.impactLog };
    },
  },
});

export const { setDossier, logImpact, clearImpactLog, resetDossier } = dossierSlice.actions;

export const selectDossier = (state: RootState): DossierState => state.dossier;

export default dossierSlice.reducer;
