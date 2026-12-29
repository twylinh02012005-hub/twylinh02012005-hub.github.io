/**
 * Kích thước tàu và cảng dùng chung cho phần tính toán và giao diện.
 * File này không import `three`, nhờ vậy khung trang và store hiện ngay mà không phải chờ tải thư viện 3D.
 */

export const FEEDER_LOA = 150;
export const FEEDER_LPP = 140;
export const FEEDER_BEAM = 25;
export const FEEDER_DEPTH = 14;
export const FEEDER_DESIGN_DRAFT = 8.6;
/** Buồng lái: cao độ tính từ boong lái tại z = deckZ; mắt người quan sát ở giữa dải kính phía trước. */
export const BRIDGE = { deckZ: -60, centerAboveDeck: 10.6, eyeAboveDeck: 11.3, eyeZ: -54.4 };

/** Màu sơn vỏ, dùng chung cho mô hình 3D và các bản vẽ. */
export const HULL_PAINT = { bottom: '#cf4a38', boottop: '#11181d', topside: '#3c82bb' };

/**
 * Boong mũi nâng và thành chắn sóng, chỉ để vẽ (m). `z0` là vách sau, nằm trước miệng hầm mũi;
 * cao độ tính từ ki. Không tham gia tính thủy tĩnh hay tầm nhìn.
 */
export const FORECASTLE = {
  z0: 62.1,
  deckY: FEEDER_DEPTH + 2.6,
  railY: (z: number): number => FEEDER_DEPTH + 3.7 + 0.9 * Math.max(0, (z - 62.1) / 12.9) ** 2,
};

/** Trục chân vịt và đỉnh cánh, tính từ ki (m). */
export const PROPELLER_AXIS = 3.1;
export const PROPELLER_TOP = 5.75;

/** Mớn nước tối đa trên thanh trượt (theo boong giữa tàu của SV Feeder 1200). */
export const HULL_DRAFT_MAX = 13.5;
export const HULL_KG_MAX = 13.5;

export const QUAY_EDGE_X = 14.2;
export const QUAY_TOP_Y = 6.9;
export const QUAY_BASE_Y = -3;
// Đáy phẳng giả định cho bài mô phỏng, chưa có số liệu khảo sát.
export const BERTH_BED_Y = QUAY_BASE_Y;
/** Cao độ mặt nước trong cảnh 3D (m); không phải mớn nước của tàu. */
export const WATER_LEVEL_Y = 6.8;
/** Độ sâu bến vẽ trong cảnh 3D, cũng là độ sâu mặc định để kiểm tra khoảng nước dưới ki (m). */
export const BERTH_DEPTH = WATER_LEVEL_Y - BERTH_BED_Y;

/** Cẩu bờ, cao độ tính từ mặt cầu tàu (m): hai ray, tâm và chiều dài cần, đỉnh tháp. */
export const STS_CRANE = { rails: [17.5, 32.5], boomX: 12, boomLength: 58, boomY: 35.2, apexX: 27, apexY: 44 };

/** Tỷ trọng nước chọn được tại cảng (t/m³). */
/** Tỷ trọng nước (t/m³) và độ sâu bến (m) mà chương trình nhận. */
export const DENSITY_RANGE = { min: 0.95, max: 1.05 };
export const BERTH_RANGE = { min: 4, max: 30 };
export const WATER_DENSITIES = [[1.025, 'Biển'], [1.012, 'Lợ'], [1, 'Ngọt']] as const;
