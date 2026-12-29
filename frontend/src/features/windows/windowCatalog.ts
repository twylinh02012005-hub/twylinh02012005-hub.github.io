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
  | 'loadingStability'
  | 'shipParticulars'
  | 'hydroInterp'
  | 'knTable'
  | 'containerYard'
  | 'bayPlan'
  | 'autoStow'
  | 'stabilityCalc'
  | 'operationImpact'
  | 'settingsHub'
  | 'dossierHub'
  | 'report';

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
    subtitle: 'Lát cắt thuỷ tĩnh và công thức',
    width: 640,
    x: 330,
    y: 90,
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
    width: 840,
    x: 240,
    y: 84,
  },
  knCurve: {
    id: 'knCurve',
    title: 'Bảng KN & GZ',
    subtitle: 'Đường cong ổn định của trạng thái tải hiện tại',
    width: 580,
    x: 340,
    y: 130,
  },
  generalArrangement: {
    id: 'generalArrangement',
    title: 'Bản bố trí chung',
    subtitle: 'SV Feeder 1200 — nhìn bên và bằng',
    width: 1000,
    x: 120,
    y: 76,
  },
  tankTable: {
    id: 'tankTable',
    title: 'Bảng dung két',
    subtitle: 'Dung tích két và thước đo mực',
    width: 1000,
    x: 200,
    y: 170,
  },
  stowagePlan: {
    id: 'stowagePlan',
    title: 'Sơ đồ xếp dỡ theo cảng',
    subtitle: 'Mặt bằng bay × hàng — bấm ô để thêm/dỡ/di chuyển',
    width: 750,
    x: 210,
    y: 80,
  },
  loadingStability: {
    id: 'loadingStability',
    title: 'Ổn định khi xếp dỡ',
    subtitle: 'KG, Δ, mớn, độ chúi, góc nghiêng, IMO và thời tiết',
    width: 560,
    x: 330,
    y: 120,
  },
  shipParticulars: {
    id: 'shipParticulars',
    title: 'Thông số tàu',
    subtitle: 'Kích thước, trọng lượng, sức chở và két của SV Feeder 1200',
    width: 460,
    x: 290,
    y: 100,
  },
  hydroInterp: {
    id: 'hydroInterp',
    title: 'Bảng thủy tĩnh & nội suy',
    subtitle: 'Tra thủy tĩnh của tàu tại một mớn nước bất kỳ',
    width: 840,
    x: 300,
    y: 140,
  },
  knTable: {
    id: 'knTable',
    title: 'Bảng KN / GZ',
    subtitle: 'KN của tàu theo lượng chiếm nước và góc nghiêng',
    width: 700,
    x: 450,
    y: 160,
  },
  containerYard: {
    id: 'containerYard',
    title: 'Bãi chứa và cẩu bờ',
    subtitle: 'Sơ đồ xếp dỡ container và cẩu bờ của cảng',
    width: 440,
    x: 300,
    y: 100,
  },
  bayPlan: {
    id: 'bayPlan',
    title: 'Mặt cắt bay',
    subtitle: 'Vị trí Bay·Row·Tier (BBRRTT) của container',
    width: 880,
    x: 150,
    y: 70,
  },
  autoStow: {
    id: 'autoStow',
    title: 'Xếp dỡ tự động & bài học',
    subtitle: 'Theo cảng, khối lượng; cập cảng; kịch bản thiết lập sẵn',
    width: 620,
    x: 240,
    y: 90,
  },
  stabilityCalc: {
    id: 'stabilityCalc',
    title: 'Bảng tính ổn định',
    subtitle: 'KG, GM₀, Δ, mớn, chúi, GZ, IMO, thời tiết, chu kỳ lắc, mặt thoáng',
    width: 800,
    x: 190,
    y: 80,
  },
  operationImpact: {
    id: 'operationImpact',
    title: 'Ảnh hưởng thao tác',
    subtitle: 'Xếp / dỡ / di chuyển làm thông số thay đổi ra sao',
    width: 720,
    x: 260,
    y: 110,
  },
  settingsHub: {
    id: 'settingsHub',
    title: 'Cài đặt',
    subtitle: 'Mở thành cửa sổ riêng',
    width: 340,
    x: 320,
    y: 120,
  },
  dossierHub: {
    id: 'dossierHub',
    title: 'Hồ sơ tàu',
    subtitle: 'Thủy tĩnh, KN, bố trí chung, két',
    width: 360,
    x: 340,
    y: 140,
  },
  report: {
    id: 'report',
    title: 'Báo cáo',
    subtitle: 'Xem và xuất báo cáo của trạng thái tải hiện tại',
    width: 780,
    x: 380,
    y: 76,
  },
};

export const windowIds = Object.keys(windowCatalog) as WindowId[];

/** Bề rộng nhỏ nhất và lớn nhất của panel phải (px). */
export const DOCK_WIDTH = { min: 340, max: 560 };
/** Vùng thả ở mép phải khu vực 3D để dock cửa sổ vào panel (xem DockPanel/useWindowDrag). */
export const WINDOW_DOCK_ZONE_ID = 'window-dock-zone';
export const WINDOW_DOCK_EDGE_PX = 40;
