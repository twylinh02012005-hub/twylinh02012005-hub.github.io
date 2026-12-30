import { describe, expect, it } from 'vitest';
import { cargoByPort } from '../cargoByPort';
import { planStackLabel, planStacks } from '../planGrid';
import { buildScenario } from '../scenarios';
import { BAY_CENTERS, countTeu, ROWS, type CargoContainer } from '../stowage';

const box = (over: Partial<CargoContainer>): CargoContainer =>
  ({ id: 1, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', weight: 10, feet: 40, shade: 0, ...over }) as CargoContainer;
const at = (list: CargoContainer[], bay: number, row: number) => planStacks(list).find((s) => s.bay === bay && s.row === row)!;

describe('sơ đồ xếp dỡ theo cảng', () => {
  it('có đủ mọi ô, bay từ mũi về lái', () => {
    const stacks = planStacks([]);
    expect(stacks).toHaveLength(BAY_CENTERS.length * ROWS);
    expect(stacks[0]).toMatchObject({ bay: BAY_CENTERS.length - 1, row: 0, port: null, weight: 0 });
    expect(stacks.at(-1)).toMatchObject({ bay: 0, row: ROWS - 1 });
  });

  it('gộp hầm và boong, màu theo container trên cùng', () => {
    const list = [
      box({ id: 1, zone: 'hold', port: 'hongkong', weight: 20 }),
      box({ id: 2, zone: 'deck', port: 'danang', weight: 12 }),
      box({ id: 3, zone: 'deck', tier: 1, port: 'haiphong', weight: 8 }),
    ];
    const stack = at(list, 3, 4);
    expect(stack).toMatchObject({ holdTiers: 1, deckTiers: 2, weight: 40, port: 'haiphong' });
    expect(planStackLabel(stack)).toBe('H1+D2 · 40t');
    expect(planStackLabel(at(list.slice(0, 1), 3, 4))).toBe('1T · 20t');
  });

  it('hai container 20 ft cùng tầng tính là một tầng', () => {
    const pair = [box({ id: 1, feet: 20, half: 'bow' }), box({ id: 2, feet: 20, half: 'stern' })];
    expect(at(pair, 3, 4)).toMatchObject({ deckTiers: 1, weight: 20 });
  });

  it('hầm bắt đầu từ tầng cao vẫn đếm đúng số tầng có hàng', () => {
    expect(at([box({ zone: 'hold', tier: 2 }), box({ id: 2, zone: 'hold', tier: 3 })], 3, 4).holdTiers).toBe(2);
  });

  it('tổng theo cảng và theo ô đều khớp tổng hàng của kịch bản', () => {
    const { containers } = buildScenario('good');
    const tonnes = containers.reduce((sum, c) => sum + c.weight, 0);
    const ports = cargoByPort(containers);
    expect(ports.map((p) => p.id)).toEqual(['danang', 'haiphong', 'hongkong']);
    // Phương án cũ có hàng đi cảng ngoài tuyến thì vẫn phải nêu, nếu không tổng sẽ hụt.
    expect(cargoByPort([box({ port: 'other' })]).map((p) => [p.id, p.count])).toEqual([['danang', 0], ['haiphong', 0], ['hongkong', 0], ['other', 1]]);
    expect(ports.reduce((sum, p) => sum + p.count, 0)).toBe(containers.length);
    expect(ports.reduce((sum, p) => sum + p.teu, 0)).toBe(countTeu(containers));
    expect(ports.reduce((sum, p) => sum + p.tonnes, 0)).toBeCloseTo(tonnes, 6);
    expect(planStacks(containers).reduce((sum, s) => sum + s.weight, 0)).toBeCloseTo(tonnes, 6);
  });
});
