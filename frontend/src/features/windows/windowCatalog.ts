export type WindowId =
  | 'appearance'
  | 'pointCloud'
  | 'algorithm'
  | 'model'
  | 'parameters'
  | 'about'
  | 'hydroTable'
  | 'knCurve'
  | 'generalArrangement'
  | 'tankTable'
  | 'stowagePlan'
  | 'loadingStability';

export interface WindowDescriptor {
  id: WindowId;
  title: string;
  subtitle: string;
  width: number;
  x: number;
  y: number;
}

export const windowCatalog: Record<WindowId, WindowDescriptor> = {
  appearance: {
    id: 'appearance',
    title: 'Giao diện',
    subtitle: 'Chủ đề, kích thước điểm, màu sắc',
    width: 380,
    x: 360,
    y: 96,
  },
  pointCloud: {
    id: 'pointCloud',
    title: 'Đám mây điểm',
    subtitle: 'Mật độ, cách lấy mẫu, đường nước',
    width: 400,
    x: 430,
    y: 150,
  },
  algorithm: {
    id: 'algorithm',
    title: 'Thuật toán',
    subtitle: 'Lát cắt thuỷ tĩnh và KG',
    width: 430,
    x: 330,
    y: 210,
  },
  model: {
    id: 'model',
    title: 'Mô hình tàu',
    subtitle: 'Kích thước, đa giác, nguồn',
    width: 420,
    x: 520,
    y: 120,
  },
  parameters: {
    id: 'parameters',
    title: 'Tham số',
    subtitle: 'Thuỷ tĩnh & đám mây điểm',
    width: 360,
    x: 300,
    y: 110,
  },
  about: {
    id: 'about',
    title: 'Giới thiệu',
    subtitle: 'Kiến trúc và công thức',
    width: 440,
    x: 470,
    y: 230,
  },
  hydroTable: {
    id: 'hydroTable',
    title: 'Bảng thủy tĩnh',
    subtitle: 'Từ đám mây điểm vỏ, theo mớn nước',
    width: 620,
    x: 260,
    y: 84,
  },
  knCurve: {
    id: 'knCurve',
    title: 'Bảng KN & GZ',
    subtitle: 'Đường cong ổn định tại mớn nước hiện tại',
    width: 580,
    x: 340,
    y: 130,
  },
  generalArrangement: {
    id: 'generalArrangement',
    title: 'Bản bố trí chung',
    subtitle: 'SV Feeder 1200 — nhìn bên và bằng',
    width: 760,
    x: 170,
    y: 76,
  },
  tankTable: {
    id: 'tankTable',
    title: 'Bảng dung két',
    subtitle: 'Dung tích két và thước đo mực',
    width: 560,
    x: 410,
    y: 170,
  },
  stowagePlan: {
    id: 'stowagePlan',
    title: 'Sơ đồ xếp dỡ theo cảng',
    subtitle: 'Plan bay × hàng — bấm ô để thêm/dỡ/di chuyển',
    width: 680,
    x: 210,
    y: 80,
  },
  loadingStability: {
    id: 'loadingStability',
    title: 'Ổn định khi xếp dỡ',
    subtitle: 'KG, Δ, mớn, trim, heel, IMO & thời tiết',
    width: 560,
    x: 330,
    y: 120,
  },
};

export const windowIds = Object.keys(windowCatalog) as WindowId[];

/** Vùng thả ở mép phải khu vực 3D để dock cửa sổ vào panel (xem DockPanel/useWindowDrag). */
export const WINDOW_DOCK_ZONE_ID = 'window-dock-zone';
export const WINDOW_DOCK_EDGE_PX = 40;
