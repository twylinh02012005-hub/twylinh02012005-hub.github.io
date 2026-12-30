import { dischargeOrder, overstowed } from './autoStow';
import { overlaps, STACK_LIMITS, type CargoContainer, type PortId } from './stowage';

/** Nguyên tắc cảng dỡ: hàng dỡ trước không được nằm dưới hàng dỡ sau, trong cùng chồng và giữa boong với hầm của một bay. */

export type Place = Pick<CargoContainer, 'bay' | 'row' | 'tier' | 'zone' | 'feet' | 'half'>;
/** Cảng dỡ của container sắp xếp; `auto`: tự chọn theo tuyến. */
export type PortChoice = PortId | 'auto';

/** Hàng phải nhấc `place` ra mới lấy được: nằm dưới trong cùng chồng, hoặc trong hầm khi `place` ở trên nắp hầm. */
const under = (containers: readonly CargoContainer[], place: Place): CargoContainer[] => containers.filter((c) => c.bay === place.bay && (
  (place.zone === 'deck' && c.zone === 'hold') || (c.zone === place.zone && c.row === place.row && c.tier < place.tier && overlaps(c, place))));

/** Hàng dỡ trước mà container đi `port` đặt ở `place` sẽ đè lên. */
export const buriedBy = (containers: readonly CargoContainer[], place: Place, port: PortId): CargoContainer[] =>
  under(containers, place).filter((c) => dischargeOrder(c.port) < dischargeOrder(port));

/** Tàu chưa có hàng ở tầng đó: đáy hầm cho cảng cuối tuyến, phía trên cho cảng ghé trước. */
const usualPort = ({ zone, tier }: Place): PortId => (zone === 'deck' ? 'danang' : tier <= 1 ? 'hongkong' : 'haiphong');

/** Vì sao tự động chọn cảng đó: `below` bên dưới có hàng dỡ sớm hơn, `level` theo hàng cùng tầng, `usual` tầng còn trống. */
export type PortReason = 'below' | 'level' | 'usual';

/** Cảng dỡ hợp với chỗ này: theo cảng đang chiếm nhiều nhất ở cùng tầng của phương án, nhưng không đè lên hàng dỡ trước. */
export function autoPort(containers: readonly CargoContainer[], place: Place): { port: PortId; why: PortReason } {
  const counts = new Map<PortId, number>();
  // Hàng 'other' của phương án cũ không nằm trên tuyến nên không xếp thêm theo nó.
  for (const c of containers) if (c.zone === place.zone && c.tier === place.tier && c.port !== 'other') counts.set(c.port, (counts.get(c.port) ?? 0) + 1);
  const level = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const wanted = level ?? usualPort(place);
  const below = under(containers, place).map((c) => c.port).sort((a, b) => dischargeOrder(a) - dischargeOrder(b));
  if (below.length && dischargeOrder(below[0]) < dischargeOrder(wanted)) return { port: below[0], why: 'below' };
  return { port: wanted, why: level ? 'level' : 'usual' };
}

export const portFor = (containers: readonly CargoContainer[], place: Place): PortId => autoPort(containers, place).port;

export const choosePort = (containers: readonly CargoContainer[], place: Place, choice: PortChoice): PortId =>
  (choice === 'auto' ? portFor(containers, place) : choice);

/**
 * Đổi chỗ các container cùng cỡ để hàng dỡ trước nằm trên. Chỉ đổi trong cùng một bay nên độ chúi không đổi, và chọn
 * container nặng gần bằng nhau nên các chồng không quá tải thêm. Trả về null khi không bớt được container nào bị đè.
 */
export function restowByPort(containers: readonly CargoContainer[]): { containers: CargoContainer[]; moved: number; left: number } | null {
  const items = containers.map((c) => ({ ...c }));
  const swap = (a: CargoContainer, b: CargoContainer) => {
    const { row, tier, zone, half } = a;
    Object.assign(a, { row: b.row, tier: b.tier, zone: b.zone, half: b.half });
    Object.assign(b, { row, tier, zone, half });
  };
  const load = (at: CargoContainer) => items.reduce((sum, c) => sum
    + (c.bay === at.bay && c.zone === at.zone && c.row === at.row && overlaps(c, at) ? c.weight / (c.feet === 20 ? 1 : 2) : 0), 0);
  const order = (c: CargoContainer) => dischargeOrder(c.port);
  const share = (c: CargoContainer) => (c.feet === 20 ? 1 : 2);
  for (const bay of new Set(items.map((c) => c.bay))) {
    const inBay = items.filter((c) => c.bay === bay);
    for (const feet of [20, 40]) {
      const same = inBay.filter((c) => (c.feet ?? 40) === feet);
      // Boong với hầm: mỗi lần đổi đưa một container dỡ sau xuống hầm.
      for (let found = true; found;) {
        found = false;
        const late = same.filter((c) => c.zone === 'deck').sort((a, b) => order(b) - order(a));
        for (const upper of late) {
          const lower = same.filter((c) => c.zone === 'hold' && order(c) < order(upper)
            && load(c) + (upper.weight - c.weight) / share(c) <= Math.max(load(c), STACK_LIMITS.hold)
            && load(upper) + (c.weight - upper.weight) / share(c) <= Math.max(load(upper), STACK_LIMITS.deck))
            .sort((a, b) => order(a) - order(b) || Math.abs(a.weight - upper.weight) - Math.abs(b.weight - upper.weight))[0];
          if (!lower) continue;
          swap(upper, lower);
          found = true;
          break;
        }
      }
      // Trong từng chồng: dỡ sau nằm dưới, cùng cảng thì nặng nằm dưới.
      const stacks = new Map<string, CargoContainer[]>();
      for (const c of same) {
        const key = `${c.zone}:${c.row}:${c.half ?? ''}`;
        stacks.set(key, [...(stacks.get(key) ?? []), c]);
      }
      for (const stack of stacks.values()) {
        const tiers = stack.map((c) => c.tier).sort((a, b) => a - b);
        stack.sort((a, b) => order(b) - order(a) || b.weight - a.weight).forEach((c, i) => { c.tier = tiers[i]; });
      }
    }
  }
  const left = overstowed(items).length;
  if (left >= overstowed([...containers]).length) return null;
  const moved = items.filter((c, i) => (['row', 'tier', 'zone', 'half'] as const).some((key) => c[key] !== containers[i][key])).length;
  return { containers: items, moved, left };
}
