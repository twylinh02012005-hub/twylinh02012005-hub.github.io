import { bayPlanCapacityTeu } from './autoStow';
import { LIGHTSHIP } from './loadingStability';
import {
  FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP,
} from './shipConstants';
import { BAY_CENTERS, BAY_TIER_CAPS, displayBayNumber, MAX_HOLD_TIERS, rowsForBay, STACK_LIMITS } from './stowage';
import { totalCapacity } from './tanks';
import type { HydrostaticRow } from '../types/ship';
import { interpolateHydrostatic } from './hydrostaticTable';

export interface ShipParticularItem {
  label: string;
  value: number | string;
  unit?: string;
  digits?: number;
}
export interface ShipParticularGroup {
  title: string;
  items: ShipParticularItem[];
}

const SEA_WATER = 1.025;
const widestRows = (zone: 'deck' | 'hold') => Math.max(...BAY_CENTERS.map((_, bay) => {
  const [first, last] = rowsForBay(bay, zone);
  return last - first + 1;
}));

/** Thông số của tàu đang mô phỏng, lấy từ chính các hằng số và bảng thủy tĩnh dùng để tính. */
export function shipParticulars(rows: HydrostaticRow[]): ShipParticularGroup[] {
  const summer = interpolateHydrostatic(rows, FEEDER_DESIGN_DRAFT);
  // Bảng thủy tĩnh theo tỷ trọng tại cảng; lượng chiếm nước thiết kế luôn tính ở nước biển.
  const displacement = summer ? Math.round((summer.volume * SEA_WATER) / 10) * 10 : null;
  const bays = BAY_CENTERS.map((_, bay) => String(displayBayNumber(bay)).padStart(2, '0')).reverse();
  return [
    { title: 'Kích thước', items: [
      { label: 'Chiều dài toàn bộ LOA', value: FEEDER_LOA, unit: 'm' },
      { label: 'Chiều dài giữa hai đường vuông góc Lpp', value: FEEDER_LPP, unit: 'm' },
      { label: 'Chiều rộng B', value: FEEDER_BEAM, unit: 'm' },
      { label: 'Chiều cao mạn D', value: FEEDER_DEPTH, unit: 'm' },
      { label: 'Mớn nước thiết kế (mùa hè)', value: FEEDER_DESIGN_DRAFT, unit: 'm', digits: 2 },
    ] },
    { title: 'Trọng lượng', items: [
      { label: 'Tàu không', value: LIGHTSHIP.weight, unit: 't' },
      { label: 'Trọng tâm tàu không: KG', value: LIGHTSHIP.kg, unit: 'm', digits: 2 },
      { label: 'Trọng tâm tàu không: LCG từ AP', value: LIGHTSHIP.lcgFromAP, unit: 'm', digits: 2 },
      { label: 'Lượng chiếm nước ở mớn thiết kế, nước biển', value: displacement ?? '—', unit: 't' },
      { label: 'Trọng tải ở mớn thiết kế', value: displacement ? displacement - LIGHTSHIP.weight : '—', unit: 't' },
      { label: 'Hệ số béo Cb ở mớn thiết kế', value: summer?.cb ?? '—', digits: 3 },
    ] },
    { title: 'Sức chở container', items: [
      { label: 'Số vị trí theo sơ đồ bay', value: bayPlanCapacityTeu(), unit: 'TEU' },
      { label: `Bay 40 ft (${bays[0]} ở mũi đến ${bays[bays.length - 1]} ở lái)`, value: BAY_CENTERS.length, unit: 'bay' },
      { label: 'Số hàng ngang nhiều nhất: boong / hầm', value: `${widestRows('deck')} / ${widestRows('hold')}`, unit: 'hàng' },
      { label: 'Số tầng nhiều nhất: boong / hầm', value: `${Math.max(...BAY_TIER_CAPS)} / ${MAX_HOLD_TIERS}`, unit: 'tầng' },
      { label: 'Tải tối đa một chồng: boong / hầm', value: `${STACK_LIMITS.deck} / ${STACK_LIMITS.hold}`, unit: 't' },
    ] },
    { title: 'Dung tích két', items: [
      { label: 'Nước dằn', value: totalCapacity('Nước dằn'), unit: 'm³' },
      { label: 'Nhiên liệu', value: totalCapacity('Nhiên liệu'), unit: 'm³' },
      { label: 'Nước ngọt', value: totalCapacity('Nước ngọt'), unit: 'm³' },
      { label: 'Két khác', value: totalCapacity('Khác'), unit: 'm³' },
    ] },
  ];
}
