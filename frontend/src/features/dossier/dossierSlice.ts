import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type {
  HydrostaticRow,
  ImoCriterion,
  ImoGzCriterion,
  ImpactResult,
  KnPoint,
  KnRow,
  OpsResult,
  QcvnWeatherResult,
  SmallAngleRow,
  StrengthResult,
  WeatherResult,
} from '../../types/ship';
import type { CargoContainer } from '../../services/stowage';
import type { SafetyInput } from '../../services/safetyAssessment';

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

export type PlannedLoading = Omit<SafetyInput, 'clearance' | 'berthDepth'>;

export interface DossierState {
  /** Hàng đã dùng để tính các kết quả bên dưới; có thể chậm hơn hàng đang có trên tàu một nhịp. */
  containers: CargoContainer[] | null;
  clearance: number | null;
  rows: HydrostaticRow[];
  /** Bảng KN theo lượng chiếm nước; chỉ tính khi cửa sổ Bảng KN đang mở. */
  knRows: KnRow[];
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  qcvnWeather: QcvnWeatherResult | null;
  gzCriteria: ImoGzCriterion[];
  cargoKn: KnPoint[];
  smallAngle: SmallAngleRow[];
  strength: StrengthResult | null;
  /** Vùng khuất trước mũi nhìn từ buồng lái (m). */
  blind: number | null;
  impact: ImpactResult | null;
  /** Trạng thái tải khi cẩu xếp xong cả phương án; null khi không xếp cả loạt. */
  planned: PlannedLoading | null;
  impactLog: ImpactLogEntry[];
}

const initialState: DossierState = {
  containers: null,
  clearance: null,
  rows: [],
  knRows: [],
  ops: null,
  criteria: [],
  weather: null,
  qcvnWeather: null,
  gzCriteria: [],
  cargoKn: [],
  smallAngle: [],
  strength: null,
  blind: null,
  impact: null,
  planned: null,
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
    /** Ghi kết quả tính. Có so sánh "trước → sau" thì ghi luôn vào nhật ký, mỗi thao tác một dòng. */
    setDossier(state, action: PayloadAction<Partial<Omit<DossierState, 'impactLog'>>>) {
      Object.assign(state, action.payload);
      const { impact } = action.payload;
      if (!impact) return;
      const entry: ImpactLogEntry = {
        opId: impact.opId,
        label: impact.label,
        before: snapshotOf(impact.before),
        after: snapshotOf(impact.after),
      };
      const index = state.impactLog.findIndex((item) => item.opId === impact.opId);
      if (index >= 0) state.impactLog[index] = entry;
      else state.impactLog = [entry, ...state.impactLog].slice(0, 40);
    },
    clearImpactLog(state) {
      state.impactLog = [];
    },
  },
});

export const { setDossier, clearImpactLog } = dossierSlice.actions;

export const selectDossier = (state: RootState): DossierState => state.dossier;

export default dossierSlice.reducer;
