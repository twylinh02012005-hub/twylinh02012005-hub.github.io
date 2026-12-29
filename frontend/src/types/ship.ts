export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Bounds3 {
  min: Vec3;
  max: Vec3;
}

export interface ShipModelMeta {
  name: string;
  url: string;
  triangles: number;
  vertices: number;
  bounds: Bounds3;
}

export interface PointCloudData {
  positions: Float32Array;
  colors: Float32Array | null;
  count: number;
  bounds: Bounds3;
}

export interface HydrostaticsResult {
  draft: number;
  volume: number;
  displacement: number;
  waterplaneArea: number;
  tpc: number;
  lcb: number;
  kb: number;
  bmt: number;
  bml: number;
  gm: number;
}

export interface HydrostaticRow {
  draft: number;
  volume: number;
  displacement: number;
  waterplaneArea: number;
  kb: number;
  bmt: number;
  bml: number;
  kmt: number;
  kml: number;
  lcb: number;
  lcf: number;
  tpc: number;
  mtc: number;
  cb: number;
  cwp: number;
}

/** Một dòng bảng KN: giá trị theo KN_TABLE_ANGLES. */
export interface KnRow {
  displacement: number;
  draft: number;
  kn: number[];
}

export interface KnPoint {
  angle: number;
  kn: number;
  gz: number;
}

export interface OpsResult {
  displacement: number;
  volume: number;
  /** Vỏ tàu đủ sức nổi cho Δ. Nếu không, mớn bị chặn ở mép boong và các số liệu khác chỉ để tham khảo. */
  afloat: boolean;
  draftMid: number;
  draftStern: number;
  draftBow: number;
  trimByStern: number;
  tanTrim: number;
  heelDeg: number;
  tanHeel: number;
  kg: number;
  kgCorr: number;
  fsc: number;
  gm: number;
  kmt: number;
  lcgFromAP: number;
  lcfFromAP: number;
  cargoWeight: number;
  cargoTeu: number;
  ballastWeight: number;
  rollPeriod: number;
  /** Bảng trọng lượng (tàu không, tiêu hao, dằn, hàng theo bay). */
  items: WeightItem[];
  /** Trạng thái từng két (mức đầy, trọng tâm, mômen mặt thoáng). */
  tanks: TankRow[];
  consumablesWeight: number;
  /** GM chưa hiệu chỉnh mặt thoáng = KM − KG. */
  gmSolid: number;
  /** Tổng mômen mặt thoáng ΣFSM = Σρ·i (t·m). */
  fsm: number;
  /** Trọng tâm ngang TCG (m, + mạn phải). */
  tcg: number;
  lcbFromAP: number;
  kb: number;
  bmt: number;
  bml: number;
  kml: number;
  /** GM dọc (đã hiệu chỉnh mặt thoáng). */
  gml: number;
  tpc: number;
  /** Mômen làm thay đổi chúi 1 cm (t·m/cm). */
  mctc: number;
  waterplaneArea: number;
  cb: number;
  freeboard: number;
  /** Góc ngập mép boong φd (°). */
  deckEdgeAngle: number;
  /** Hệ số C trong công thức chu kỳ lắc IMO. */
  rollC: number;
  density: number;
  /** Diện tích hứng gió (mặt bên trên đường nước), dùng cho tiêu chí thời tiết. */
  windItems: WindItem[];
  windArea: number;
  /** Cao độ tâm diện tích hứng gió so với đường cơ bản (m). */
  windCentroid: number;
}

export type WeightGroup = 'lightship' | 'consumables' | 'ballast' | 'cargoHold' | 'cargoDeck';

export interface WeightItem {
  id: string;
  label: string;
  group: WeightGroup;
  weight: number;
  vcg: number;
  lcgFromAP: number;
  tcg: number;
  fsm: number;
  count?: number;
}

export interface TankRow {
  id: string;
  name: string;
  group: string;
  fill: number;
  volume: number;
  weight: number;
  vcg: number;
  lcgFromAP: number;
  tcg: number;
  inertia: number;
  fsm: number;
  slack: boolean;
}

export interface WindItem {
  /** Loại mặt hứng gió. Phép tính dựa vào mục này, `label` chỉ để hiển thị. */
  kind: 'hull' | 'hatch' | 'deckCargo' | 'structure';
  label: string;
  area: number;
  centroid: number;
}

/** Một dòng bảng ổn định góc nghiêng nhỏ. */
export interface SmallAngleRow {
  angle: number;
  /** GZ = GM·sinφ (công thức ổn định ban đầu). */
  gzInitial: number;
  /** GZ = sinφ·(GM + ½·BMT·tan²φ) (công thức thành thẳng). */
  gzWallSided: number;
  /** GZ từ đường cong KN thực (không kể TCG). */
  gzKn: number;
  /** Mômen hồi phục M = Δ·GZ (t·m), theo GZ thực. */
  moment: number;
}

export interface MassSummary {
  count: number;
  weight: number;
  vcg: number;
  lcgFromAP: number;
  tcg: number;
}

/** Ảnh hưởng của thao tác xếp/dỡ/di chuyển gần nhất lên các thông số ổn định. */
export interface ImpactResult {
  opId: number;
  label: string;
  kind: string;
  loaded: MassSummary;
  discharged: MassSummary;
  /** Container di chuyển: tổng w và dịch chuyển trọng tâm trung bình theo khối lượng. */
  shifted: MassSummary & { dz: number; dx: number; dy: number };
  before: OpsResult;
  /** Trạng thái trước nhưng đã dùng nước dằn, tiêu hao và tỷ trọng nước mới: tách riêng ảnh hưởng của hàng. */
  base: OpsResult;
  after: OpsResult;
}

/** Giới hạn mômen nước lặng tham chiếu ở giữa tàu (t·m), suy từ IACS UR S7/S11. */
export interface StrengthLimits {
  cb: number;
  /** Môđun chống uốn tối thiểu (cm³). */
  sectionModulus: number;
  hog: number;
  sag: number;
}

export interface StrengthResult {
  /** Hoành độ từ AP (m) của các mép đoạn; shear, moment và giới hạn lấy tại đây. */
  position: number[];
  /** Hoành độ tâm đoạn (m); weight và buoyancy lấy tại đây. */
  centers: number[];
  /** t/m */
  weight: number[];
  buoyancy: number[];
  /** t */
  shear: number[];
  /** t·m, dương là vồng (hogging), âm là võng (sagging). */
  moment: number[];
  limitHog: number[];
  limitSag: number[];
  totalWeight: number;
  maxShear: { value: number; x: number };
  maxMoment: { value: number; x: number };
  /** Vị trí có tỷ lệ mômen/giới hạn lớn nhất. */
  governing: { value: number; x: number; limit: number; usage: number } | null;
  limits: StrengthLimits | null;
}

export interface ImoCriterion {
  id: string;
  label: string;
  value: number;
  required: number;
  unit: string;
  pass: boolean;
}

export interface WeatherResult {
  lw1: number;
  lw2: number;
  /** Góc nghiêng tĩnh dưới gió ổn định lw1 (°). */
  phi0: number;
  /** Góc lắc về phía gió φ1 = 109·k·X1·X2·√(r·s) (°). */
  phi1: number;
  /** Giới hạn trên của diện tích b: min(50°, φf, φc) (°). */
  phi2: number;
  /** Giao điểm thứ nhất của lw2 với GZ (°). */
  phiC1: number;
  /** Giao điểm thứ hai của lw2 với GZ (°), NaN nếu không cắt trong phạm vi tính. */
  phiC2: number;
  phiF: number;
  areaA: number;
  areaB: number;
  pass: boolean;
  phi0Limit: number;
  phi0Pass: boolean;
  windPressure: number;
  windArea: number;
  leverZ: number;
  X1: number;
  X2: number;
  k: number;
  /** Hệ số K tra bảng khi chưa xét chồng container trên boong. */
  kBase: number;
  /** Tỷ số hiệu chỉnh theo diện tích hứng gió của chồng container. */
  kCargoFactor: number;
  r: number;
  s: number;
  OG: number;
  rollPeriod: number;
  bOverD: number;
  cb: number;
  akRatio: number;
}

/** Kết quả tiêu chí ổn định thời tiết theo QCVN 21:2016/BGTVT. */
export interface QcvnWeatherResult {
  /** Lucht gió quy định theo QCVN 21 (N/m²) */
  windPressure: number;
  /** Ląd gió xoay (heeling lever do gió) (m) */
  lw: number;
  /** Gói lắc do sóng ước lượng φ₀ (°) */
  phi0: number;
  /** Gói tràn mép boong φ₁ (°) */
  phi1: number;
  /** Diện tích gió áp mặt chiếu trên mực nước (m·rad) */
  areaA: number;
  /** Diện tích khôi phục dưới đường cong GZ (m·rad) */
  areaB: number;
  /** Gói nghiêng tối đa cho phép (°) */
  maxHeelAngle: number;
  pass: boolean;
}

/** Tiêu chí đánh giá GZ bổ sung theo IMO IS Code. */
export interface ImoGzCriterion {
  id: string;
  label: string;
  value: number;
  required: number;
  unit: string;
  pass: boolean;
}
