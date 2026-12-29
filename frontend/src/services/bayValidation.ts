import { positionCode, tierCapacity } from './autoStow';
import { holdBaseTier, holdSlotFits, occupies, overlaps, rowsForBay, type CargoContainer } from './stowage';

export interface BayPlanIssue {
  code: string;
  message: string;
  ids: number[];
}

/** Dữ liệu cũ không ghi chiều dài: coi là 40 ft như mọi nơi khác. */
const length = (c: CargoContainer) => c.feet ?? 40;

/** Kiểm tra các quy tắc hình học của Bay Plan trước khi đưa hàng lên tàu. */
export function validateBayPlan(containers: CargoContainer[]): BayPlanIssue[] {
  const issues: BayPlanIssue[] = [];
  const seen = new Set<string>();
  const add = (code: string, message: string, ids: number[]) => {
    const key = code + ':' + ids.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      issues.push({code, message, ids});
    }
  };
  // Gom sẵn theo ô: dò cả danh sách cho từng container mất hơn nửa giây khi tàu đầy.
  const slots = new Map<string, CargoContainer[]>();
  const slotKey = (c: CargoContainer, tier: number) => `${c.zone}:${c.bay}:${c.row}:${tier}`;
  for (const c of containers) {
    const key = slotKey(c, c.tier);
    const items = slots.get(key);
    if (items) items.push(c);
    else slots.set(key, [c]);
  }
  const at = (c: CargoContainer, tier: number) => slots.get(slotKey(c, tier)) ?? [];

  for (const c of containers) {
    const code = positionCode(c);
    const bay = Number(code.slice(0, 2));
    // `tier` trong CargoContainer là chỉ số nội bộ bắt đầu từ 0. Mã BBRRTT
    // hiển thị 02/04/06 hoặc 82/84/86, vì vậy không được dùng số TT để so
    // trực tiếp với số tầng tối đa.
    const [rowStart, rowEnd] = rowsForBay(c.bay, c.zone);
    if (c.row < rowStart || c.row > rowEnd) add('row', `${code} nằm ngoài hàng cho phép của Bay`, [c.id]);
    const footprint = c.feet === 20 ? (c.half ?? 'bow') : undefined;
    if (c.zone === 'hold' && !holdSlotFits(c.bay, c.row, c.tier, footprint)) add('hull', `${code} nằm ngoài vỏ tàu`, [c.id]);
    // Chồng hầm ở hai đầu tàu tựa lên đáy hầm từ tầng cao hơn 02.
    const base = c.zone === 'hold' ? Math.max(0, holdBaseTier(c.bay, c.row, footprint)) : 0;
    if (c.tier >= tierCapacity(c.bay, c.zone)) add('tier', `${code} vượt sức chứa tầng của Bay`, [c.id]);
    if ((bay % 2 === 1) !== (c.feet === 20)) add('size-bay', `${code} sai quan hệ Bay lẻ 20 ft / Bay chẵn 40 ft`, [c.id]);

    const sameTier = at(c, c.tier);
    if (sameTier.some(x => length(x) !== length(c))) {
      add('mixed-tier', `${code} trộn 20 ft và 40 ft trong cùng tầng`, sameTier.map(x => x.id));
    }
    for (const x of sameTier) {
      if (x !== c && length(x) === length(c) && overlaps(x, c)) {
        add('overlap', `${code} có hai container trùng một ô`, [x.id, c.id].sort((a, b) => a - b));
      }
    }
    if (c.tier > base) {
      const support = at(c, c.tier - 1);
      if (length(c) === 40) {
        const bow = support.find(x => occupies(x, 'bow'));
        const stern = support.find(x => occupies(x, 'stern'));
        if (!bow || !stern || (bow.feet === 20) !== (stern.feet === 20)) {
          add('support-40', `${code} là 40 ft nhưng thiếu hai điểm đỡ phía dưới`, [c.id, ...support.map(x => x.id)]);
        }
      } else {
        const half = c.half ?? 'bow';
        if (!support.some(x => x.feet === 20 && occupies(x, half))) {
          add('support-20', `${code} là 20 ft nhưng chưa có hàng 20 ft đỡ bên dưới`, [c.id, ...support.map(x => x.id)]);
        }
      }
    }
  }
  return issues;
}
