import { BAY_CENTERS, ROWS, topContainer, type CargoContainer, type PortId } from './stowage';
import { formatNumber } from '../utils/math';

/** Một chồng container nhìn từ trên xuống: gộp cả hầm và boong của một ô bay × hàng. */
export interface PlanStack {
  bay: number;
  row: number;
  deckTiers: number;
  holdTiers: number;
  /** Tổng khối lượng cả chồng (t). */
  weight: number;
  /** Cảng dỡ của container trên cùng; null khi ô trống. */
  port: PortId | null;
}

/** Mọi ô của sơ đồ, bay từ mũi về lái, mỗi bay từ hàng 0. */
export function planStacks(containers: CargoContainer[]): PlanStack[] {
  const cells = new Map<string, CargoContainer[]>();
  for (const c of containers) {
    const key = `${c.bay}:${c.row}`;
    const list = cells.get(key);
    if (list) list.push(c); else cells.set(key, [c]);
  }
  return BAY_CENTERS.map((_, bay) => bay).reverse().flatMap((bay) => Array.from({ length: ROWS }, (_, row): PlanStack => {
    const items = cells.get(`${bay}:${row}`) ?? [];
    // Hai container 20 ft cạnh nhau nằm cùng một tầng nên chỉ tính một.
    const tiers = (zone: CargoContainer['zone']) => new Set(items.filter((c) => c.zone === zone).map((c) => c.tier)).size;
    const top = topContainer(items, bay, row, 'deck') ?? topContainer(items, bay, row, 'hold');
    return { bay, row, deckTiers: tiers('deck'), holdTiers: tiers('hold'), weight: items.reduce((sum, c) => sum + c.weight, 0), port: top?.port ?? null };
  }));
}

/** Chữ trong ô: số tầng và tổng tấn; có cả hầm lẫn boong thì tách H và D. */
export function planStackLabel({ deckTiers, holdTiers, weight }: PlanStack): string {
  const tiers = deckTiers && holdTiers ? `H${holdTiers}+D${deckTiers}` : `${deckTiers + holdTiers}T`;
  return `${tiers} · ${formatNumber(weight, 0)}t`;
}
