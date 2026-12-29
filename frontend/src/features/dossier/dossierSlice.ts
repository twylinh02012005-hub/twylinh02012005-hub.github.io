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
  SmallAngleRow,
  StrengthResult,
  WeatherResult,
} from '../../types/ship';
import type { LogKind } from '../../services/operations';
import type { CargoContainer } from '../../services/stowage';
import type { StabilityTrack } from '../../services/liftTimeline';
import type { HullModel } from '../../services/loadingDossier';
import type { PlannedLoading } from '../../services/safetyAssessment';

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
  kind: LogKind;
  label: string;
  before: StateSnapshot;
  after: StateSnapshot;
}

export interface DossierState {
  /** Hàng đã dùng để tính các kết quả bên dưới; có thể chậm hơn hàng đang có trên tàu một nhịp. */
  containers: CargoContainer[] | null;
  /** Hình dáng vỏ đã dùng để tính, để bảng Excel ghi đúng các lát cắt đó. */
  hull: HullModel | null;
  clearance: number | null;
  rows: HydrostaticRow[];
  /** Bảng KN theo lượng chiếm nước; chỉ tính khi cửa sổ Bảng KN đang mở. */
  knRows: KnRow[];
  ops: OpsResult | null;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  gzCriteria: ImoGzCriterion[];
  cargoKn: KnPoint[];
  smallAngle: SmallAngleRow[];
  strength: StrengthResult | null;
  /** Vùng khuất trước mũi nhìn từ buồng lái (m). */
  blind: number | null;
  impact: ImpactResult | null;
  /** Trạng thái tải khi cẩu xếp xong cả phương án; null khi không xếp cả loạt. */
  planned: PlannedLoading | null;
  /** GM dọc theo lượt cẩu trên thanh xem lại; null khi không có lượt nào để xem. */
  track: StabilityTrack | null;
  impactLog: ImpactLogEntry[];
  /** Số của thao tác mới nhất đã vào nhật ký, để dòng đã xóa không hiện lại khi tính lại. */
  lastLogged: number;
}

const initialState: DossierState = {
  containers: null,
  hull: null,
  clearance: null,
  rows: [],
  knRows: [],
  ops: null,
  criteria: [],
  weather: null,
  gzCriteria: [],
  cargoKn: [],
  smallAngle: [],
  strength: null,
  blind: null,
  impact: null,
  planned: null,
  track: null,
  impactLog: [],
  lastLogged: 0,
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
    /** Ghi kết quả tính, kèm các dòng nhật ký mới hoặc vừa đổi (`logged`, cũ trước mới sau). */
    setDossier(state, action: PayloadAction<Partial<Omit<DossierState, 'impactLog' | 'lastLogged'>> & { logged?: ImpactLogEntry[] }>) {
      const { logged = [], ...results } = action.payload;
      Object.assign(state, results);
      for (const entry of logged) {
        const index = state.impactLog.findIndex((item) => item.opId === entry.opId);
        if (index >= 0) state.impactLog[index] = entry;
        else if (entry.opId > state.lastLogged) {
          state.impactLog = [entry, ...state.impactLog].slice(0, 40);
          state.lastLogged = entry.opId;
        }
      }
    },
    clearImpactLog(state) {
      state.impactLog = [];
    },
  },
});

export const { setDossier, clearImpactLog } = dossierSlice.actions;

export const selectDossier = (state: RootState): DossierState => state.dossier;

export default dossierSlice.reducer;
