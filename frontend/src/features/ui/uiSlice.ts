import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootState } from '../../app/store';
import { REPORT_SECTIONS, type ReportSection } from '../../services/report';
import { BAY_CENTERS } from '../../services/stowage';
import { TANKS } from '../../services/tanks';

export type ControlsTab = 'ops' | 'scenario' | 'crane' | 'water';
export type ReadingsTab = 'draft' | 'stability' | 'weight' | 'safety';
export type QuickPanelId = 'controls' | 'readings' | 'dock';
export type DockTab = 'bay' | 'gz' | 'weather' | 'strength' | 'tank' | 'calc' | 'log' | 'lesson';
export type CalcTab = 'weights' | 'draft' | 'initial' | 'gz' | 'weather' | 'small';

/**
 * Trạng thái giao diện của toàn trang. Đóng rồi mở lại một bảng vẫn giữ nguyên lựa chọn trước đó.
 * Riêng trạng thái rê chuột và kích thước đo từ DOM vẫn để trong component vì đổi theo từng khung hình.
 */
export interface UiState {
  /** Khung 3D phóng to, các bảng bên ẩn đi. */
  viewerMaximized: boolean;
  /** Thanh góc nhìn trên khung 3D. */
  viewsOpen: boolean;

  /** Bảng nổi đang mở khi khung 3D phóng to. */
  quickPanel: QuickPanelId | null;
  controlsTab: ControlsTab;
  readingsTab: ReadingsTab;

  dockTab: DockTab;
  dockBay: number;
  /** Container đang chọn mà `dockBay` đã chuyển theo. Để ở đây vì bảng dưới bị gỡ khi khung 3D phóng to. */
  dockFollowed: { id: number; bay: number } | null;
  /** Tab Sơ đồ bay: mặt cắt của một bay hoặc bảng trình tự xếp dỡ. */
  bayView: 'diagram' | 'work';
  dockExpanded: boolean;
  /** Chiều cao do người dùng kéo; null là mặc định theo tab. */
  dockHeight: number | null;
  /** Bảng dưới phóng to phủ cả cửa sổ. */
  dockFull: boolean;

  /** Kịch bản đang chọn trong danh sách, chưa chắc đã nạp. null: theo kịch bản trên tàu. */
  scenarioChoice: string | null;
  animateScenario: boolean;
  savedPlansOpen: boolean;

  bayPlanLabels: 'weight' | 'port' | 'code';
  bayPlanClick: 'select' | 'load' | 'move';
  bayPlanBay: number | 'all';
  stowagePlanBay: number;

  calcTab: CalcTab;
  calcTanksOpen: boolean;
  calcWeightsOpen: boolean;
  calcFormulasOpen: boolean;

  tankId: string;
  arrangementTanks: boolean;
  /** Mớn đang nội suy trong bảng thủy tĩnh mẫu; null: mớn lớn nhất của bảng. */
  interpDraft: number | null;

  reportTab: 'view' | 'export';
  reportVoyage: string;
  reportAuthor: string;
  reportSections: ReportSection[];

  /** Thẻ đang thu gọn, theo tiêu đề. */
  folded: Record<string, boolean>;
}

const initialState: UiState = {
  viewerMaximized: false,
  viewsOpen: false,
  quickPanel: null,
  controlsTab: 'ops',
  readingsTab: 'draft',
  dockTab: 'bay',
  dockBay: BAY_CENTERS.length - 1,
  dockFollowed: null,
  bayView: 'diagram',
  dockExpanded: true,
  dockHeight: null,
  dockFull: false,
  scenarioChoice: null,
  animateScenario: false,
  savedPlansOpen: false,
  bayPlanLabels: 'weight',
  bayPlanClick: 'select',
  bayPlanBay: 'all',
  stowagePlanBay: 4,
  calcTab: 'weights',
  calcTanksOpen: false,
  calcWeightsOpen: true,
  calcFormulasOpen: true,
  tankId: TANKS[1].id,
  arrangementTanks: false,
  interpDraft: null,
  reportTab: 'view',
  reportVoyage: '',
  reportAuthor: '',
  // Danh sách từng container dài hàng chục trang nên mặc định không đưa vào.
  reportSections: REPORT_SECTIONS.map((s) => s.id).filter((id) => id !== 'list'),
  folded: {},
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    updateUi(state, action: PayloadAction<Partial<UiState>>) {
      Object.assign(state, action.payload);
    },
    /** Đưa sơ đồ bay tới container đang chọn, chỉ khi lựa chọn đổi. Gọi lại với cùng container thì giữ bay người dùng đang xem. */
    followSelection(state, action: PayloadAction<UiState['dockFollowed']>) {
      const [before, next] = [state.dockFollowed, action.payload];
      if (before?.id === next?.id && before?.bay === next?.bay) return;
      state.dockFollowed = next;
      if (next) state.dockBay = next.bay;
    },
    toggleFold(state, action: PayloadAction<string>) {
      state.folded[action.payload] = !state.folded[action.payload];
    },
  },
});

export const { updateUi, followSelection, toggleFold } = uiSlice.actions;

export const selectUi = (state: RootState): UiState => state.ui;

/** Đọc và ghi một mục trong `ui`, cú pháp như useState; component chỉ vẽ lại khi đúng mục đó đổi. */
export function useUi<K extends keyof UiState>(key: K): [UiState[K], (value: UiState[K]) => void] {
  const dispatch = useAppDispatch();
  const value = useAppSelector((state) => state.ui[key]);
  const set = useCallback((next: UiState[K]) => { dispatch(updateUi({ [key]: next })); }, [dispatch, key]);
  return [value, set];
}

export default uiSlice.reducer;
