import { describe, expect, it } from 'vitest';
import { holdBaseTier, rowsForBay, type CargoContainer } from '../../services/stowage';
import { cargoInPlacement, settleStacks } from './rules';

const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', feet: 40, weight: 20, shade: 0, ...over });
const tiers = (cargo: CargoContainer[]) => settleStacks(cargo)?.map((c) => [c.id, c.tier]).sort(([a], [b]) => a - b);

describe('hàng còn lại lấp chỗ trống sau khi dỡ', () => {
  it('rơi xuống theo đúng thứ tự cũ, mỗi chồng tính riêng', () => {
    expect(tiers([box(3, { tier: 4 }), box(1, { tier: 1 }), box(2, { tier: 2 }), box(4, { row: 5, tier: 3 })])).toEqual([[1, 0], [2, 1], [3, 2], [4, 0]]);
  });
  it('20 ft hai nửa bay rơi độc lập', () => {
    expect(tiers([box(1, { feet: 20, half: 'bow', tier: 2 }), box(2, { feet: 20, half: 'stern', tier: 1 }), box(3, { feet: 20, half: 'stern', tier: 3 })])).toEqual([[1, 0], [2, 0], [3, 1]]);
  });
  it('40 ft cần hai nửa bay cao bằng nhau', () => {
    const pair = [box(1, { feet: 20, half: 'bow' }), box(2, { feet: 20, half: 'stern' })];
    expect(tiers([...pair, box(3, { tier: 2 })])).toEqual([[1, 0], [2, 0], [3, 1]]);
    expect(settleStacks([pair[0], box(3, { tier: 2 })])).toBeNull();
  });
  it('trong hầm, đáy chồng là tầng thấp nhất của vỏ ở chỗ đó', () => {
    for (let bay = 0; bay < 8; bay += 1) {
      const [first, last] = rowsForBay(bay, 'hold');
      for (let row = first; row <= last; row += 1) {
        const [bow, stern] = [holdBaseTier(bay, row, 'bow'), holdBaseTier(bay, row, 'stern')];
        if (bow < 0 || bow !== stern) continue;
        expect(tiers([box(1, { zone: 'hold', bay, row, tier: 4 })])).toEqual([[1, bow]]);
      }
    }
  });
  it('không sửa danh sách đưa vào', () => {
    const cargo = [box(1, { tier: 3 }), box(2, { tier: 1 })];
    const copy = structuredClone(cargo);
    settleStacks(cargo);
    expect(cargo).toEqual(copy);
    expect(settleStacks([])).toEqual([]);
  });
});

it('lọc hàng theo vùng đang chọn', () => {
  const cargo = [box(1), box(2, { zone: 'hold' })];
  expect((['auto', 'deck', 'hold'] as const).map((p) => cargoInPlacement(cargo, p).map((c) => c.id))).toEqual([[1, 2], [1], [2]]);
});
