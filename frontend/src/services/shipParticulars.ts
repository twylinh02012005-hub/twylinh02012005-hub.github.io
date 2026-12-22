/**
 * Thông số chi tiết tàu từ file "BẢNG THUỶ TĨNH.xlsx" — sheet "Hồ sơ tàu".
 * Tàu: Honshu Silvia — Woodchips Carrier, năm xưởng 1989, nhà xưởng Imabari Shipbuilding Co., Ltd.
 */

export interface ShipParticularItem {
  label: string;
  value: string | number;
  unit?: string;
  note?: string;
  formula?: string;
}

export const SHIP_PARTICULARS: ShipParticularItem[] = [
  { label: 'Tên tàu', value: 'Honshu Silvia' },
  { label: 'Chủ sở hữu tàu', value: 'Honshu Martima S.A' },
  { label: 'Cảng đăng ký', value: 'Panama' },
  { label: 'Nhà xưởng', value: 'Imabari Shipbuilding Co., Ltd' },
  { label: 'Năm xưởng', value: 1989, unit: 'năm' },
  { label: 'Loại tàu', value: 'Woodchips Carrier' },
  { label: 'Khối lượng nhẹ', value: 7657, unit: 'T' },
  { label: 'Tổng tông số', value: 28514, unit: 'T' },
  { label: 'Tông số thuần', value: 19568, unit: 'T' },
  { label: 'Tải trọngordo', value: 35166, unit: 'T' },
  { label: 'Độ dài ngoài (LOA)', value: 179.83, unit: 'm' },
  { label: 'Dài giữa lành (LBP)', value: 170, unit: 'm' },
  { label: 'Fd (độ вышел mũi)', value: 1.45, unit: 'm' },
  { label: 'Ad (độ вышел lái)', value: 6.3, unit: 'm' },
  { label: 'Md', value: 0, unit: 'm' },
  { label: 'Chiều cao (mái boong)', value: 20.5, unit: 'm' },
  { label: 'Rộng mạn (B)', value: 30, unit: 'm' },
  { label: 'Constant', value: 131, unit: 'T' },
  {
    label: 'LBM (dài giữa lành hiệu quả)',
    value: 162.25,
    unit: 'm',
    formula: 'LBM = LBP – (Fd + Ad) = 170.00 – (1.45 + 6.30) = 162.25 m',
  },
  {
    label: 'Ghi chú',
    value: 'Hầm hàng số 4 dùng bằng két nước dằn khi tàu chạy trống.',
    note: 'No. 4 cargo hold ballast as ballast tanks when running empty.',
  },
  { label: 'Cảng đặt', value: 'NHA TRANG' },
  { label: 'Ngày đến', value: '…/02/2023' },
];

export interface ShipParticulars {
  name: string;
  owner: string;
  registeredPort: string;
  builder: string;
  year: number;
  vesselType: string;
  lightShip: number;
  grossTonnage: number;
  netTonnage: number;
  deadWeight: number;
  loa: number;
  lbp: number;
  fd: number;
  ad: number;
  md: number;
  height: number;
  breadth: number;
  constant: number;
  lbm: number;
  lbmFormula: string;
  ballastNote: string;
  portOf: string;
  arrival: string;
}

export const SHIP_PARTICULARS_DATA: ShipParticulars = {
  name: 'Honshu Silvia',
  owner: 'Honshu Martima S.A',
  registeredPort: 'Panama',
  builder: 'Imabari Shipbuilding Co., Ltd',
  year: 1989,
  vesselType: 'Woodchips Carrier',
  lightShip: 7657,
  grossTonnage: 28514,
  netTonnage: 19568,
  deadWeight: 35166,
  loa: 179.83,
  lbp: 170,
  fd: 1.45,
  ad: 6.3,
  md: 0,
  height: 20.5,
  breadth: 30,
  constant: 131,
  lbm: 162.25,
  lbmFormula: 'LBM = LBP – (Fd + Ad) = 170.00 – (1.45 + 6.30) = 162.25 m',
  ballastNote: 'No. 4 cargo hold ballast as ballast tanks when running empty.',
  portOf: 'NHA TRANG',
  arrival: '…/02/2023',
};
