import type { OpsResult, WeightGroup } from '../types/ship';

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

/** Mômen theo từng nhóm trọng lượng, bỏ nhóm trống, kèm dòng tổng. */
export function momentTable(items: OpsResult['items']): { rows: (Moments & { label: string })[]; total: Moments } {
  const rows = GROUPS.map(([group, label]) => ({ label, ...sumMoments(items.filter((item) => item.group === group)) })).filter((row) => row.w > 0);
  return { rows, total: sumMoments(items) };
}
