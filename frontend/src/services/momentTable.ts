import type { OpsResult, WeightGroup, WeightItem } from '../types/ship';
import { bayItem } from './loadingStability';
import { BAY_CENTERS, type CargoContainer } from './stowage';

const GROUPS: [WeightGroup, string][] = [
  ['lightship', 'Tàu không'],
  ['consumables', 'Nhiên liệu, dầu, nước ngọt'],
  ['ballast', 'Nước dằn'],
  ['cargoHold', 'Container trong hầm'],
  ['cargoDeck', 'Container trên boong'],
];

/** Trọng lượng (t) và ba mômen (t·m): dọc từ AP, đứng từ ky, ngang dương về mạn phải. */
export interface Moments { w: number; x: number; z: number; y: number }

export function sumMoments(items: readonly Pick<OpsResult['items'][number], 'weight' | 'lcgFromAP' | 'vcg' | 'tcg'>[]): Moments {
  return items.reduce((s, i) => ({ w: s.w + i.weight, x: s.x + i.weight * i.lcgFromAP, z: s.z + i.weight * i.vcg, y: s.y + i.weight * i.tcg }), { w: 0, x: 0, z: 0, y: 0 });
}

/** Mômen theo từng nhóm trọng lượng, kèm dòng tổng. Nhóm trống vẫn có dòng, để bảng không chèn thêm dòng khi cẩu bắt đầu xếp. */
export function momentTable(items: OpsResult['items']): { rows: (Moments & { label: string })[]; total: Moments } {
  const rows = GROUPS.map(([group, label]) => ({ label, ...sumMoments(items.filter((item) => item.group === group)) }));
  return { rows, total: sumMoments(items) };
}

/**
 * Các dòng của bảng trọng lượng trong lúc cẩu làm hàng: mọi bay thuộc lượt cẩu (`run`) đều có dòng ngay từ đầu, bay
 * chưa có hàng thì để trống. Nhờ vậy không dòng nào bị đẩy đi khi một bay bắt đầu có hàng hoặc vừa hết hàng.
 */
export function withEmptyBays(items: readonly WeightItem[], run: readonly Pick<CargoContainer, 'zone' | 'bay'>[]): WeightItem[] {
  const known = new Map(items.map((item) => [item.id, item]));
  const planned = new Set(run.map((c) => bayItem(c.zone, c.bay).id));
  const bays = (['hold', 'deck'] as const).flatMap((zone) => BAY_CENTERS.map((_, bay) => bayItem(zone, bay)).reverse())
    .flatMap((empty) => known.get(empty.id) ?? (planned.has(empty.id) ? { ...empty, weight: 0, vcg: NaN, lcgFromAP: NaN, tcg: NaN, fsm: 0 } : []));
  return [...items.filter((item) => item.group !== 'cargoHold' && item.group !== 'cargoDeck'), ...bays];
}
