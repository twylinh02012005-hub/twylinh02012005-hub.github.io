import { describe, expect, it } from 'vitest';
import { planCargo, sideCargo } from '../../components/windows/settings/arrangementCargo';
import { buildScenario } from '../scenarios';
import { planColor, type CargoContainer } from '../stowage';

const cargo = buildScenario('good').containers;
const box = (id: number, over: Partial<CargoContainer>): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', weight: 14, shade: 0, feet: 40, ...over });

describe('hàng trên bản bố trí chung', () => {
  it('tàu không hàng thì không vẽ container nào', () => {
    expect(sideCargo([], [], 'port')).toEqual([]);
    expect(planCargo([], [], 'port')).toEqual([]);
  });

  it('mỗi container xếp thêm làm tầng của nó đầy thêm, dỡ hết thì trở lại trống', () => {
    const row = Array.from({ length: 10 }, (_, i) => box(i + 1, { row: i }));
    for (const count of [1, 5, 10]) {
      const [cell, ...rest] = sideCargo(row.slice(0, count), [], 'port');
      expect(rest).toEqual([]);
      expect(cell.fill).toBeCloseTo(count / 10);
      expect(cell.half).toBeUndefined();
      expect(planCargo(row.slice(0, count), [], 'port')).toHaveLength(count);
    }
  });

  it('nhìn bên thấy container sát mạn phải, nhìn bằng thấy container trên cùng', () => {
    const port = box(1, { row: 0, port: 'danang' });
    const starboard = box(2, { row: 9, port: 'hongkong' });
    expect(sideCargo([starboard, port], [], 'port')[0].color).toBe(planColor(starboard));
    const hold = box(3, { zone: 'hold', tier: 4, port: 'haiphong' });
    const deck = box(4, { port: 'hongkong' });
    expect(planCargo([hold], [], 'port')[0]).toMatchObject({ zone: 'hold', color: planColor(hold) });
    expect(planCargo([deck, hold], [], 'port')).toMatchObject([{ zone: 'deck', color: planColor(deck) }]);
  });

  it('container 20 ft chỉ chiếm nửa bay của nó', () => {
    const stern = box(1, { feet: 20, half: 'stern' });
    const bow = box(2, { feet: 20, half: 'bow' });
    expect(sideCargo([stern], [], 'port').map((c) => c.half)).toEqual(['stern']);
    expect(planCargo([stern, bow], [], 'port').map((c) => c.half).sort()).toEqual(['bow', 'stern']);
  });

  it('ô chờ cẩu chưa có màu, xếp xong thì có; không ô nào vẽ chồng nhau', () => {
    expect(sideCargo([], [box(1, {})], 'port')).toMatchObject([{ color: undefined, fill: 0 }]);
    for (const draw of [sideCargo, planCargo]) {
      for (const done of [0, 200, cargo.length]) {
        const boxes = draw(cargo.slice(0, done), cargo.slice(done), 'port');
        expect(new Set(boxes.map((c) => c.key)).size).toBe(boxes.length);
        expect(boxes.every((c) => c.fill >= 0 && c.fill <= 1)).toBe(true);
        if (done === cargo.length) expect(boxes.every((c) => c.color)).toBe(true);
      }
    }
  });
});
