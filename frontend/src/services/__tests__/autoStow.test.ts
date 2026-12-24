import { describe, expect, it } from 'vitest';
import {
  autoStow, bayPlanCapacityTeu, containerCapacity, deckOverEmptyHold, generateCargo, heavyOverLight, overstowed, type Booking,
} from '../autoStow';
import { validateBayPlan } from '../bayValidation';
import { overloaded } from './loads';
import { LESSONS } from '../lessons';
import reducer, { applyLesson, dischargePort, runAutoStow, setCraneSpeed, undo } from '../../features/stowage/stowageSlice';

const bookings = (a: number, b: number, c: number): Booking[] => [
  { port: 'danang', count: a, minWeight: 8, maxWeight: 24 },
  { port: 'haiphong', count: b, minWeight: 8, maxWeight: 26 },
  { port: 'hongkong', count: c, minWeight: 6, maxWeight: 26 },
];
const sorted = (items: { port: string; weight: number }[]) => items.map((i) => `${i.port}:${i.weight}`).sort();

describe('xếp tự động giữ nguyên danh sách hàng', () => {
  for (const strategy of ['port-tier', 'port-deck', 'port-bay'] as const) {
    for (const seed of [1, 7, 21]) {
      for (const counts of [[90, 100, 110], [33, 57, 71], [1, 0, 0], [150, 160, 170], [270, 270, 270]] as [number, number, number][]) {
        it(`${strategy} · seed ${seed} · ${counts.join('+')}`, () => {
          const items = generateCargo(bookings(...counts), seed);
          const { containers, unplaced } = autoStow(items, { strategy });
          expect(containers.length + unplaced).toBe(items.length);
          expect(unplaced).toBe(0);
          expect(sorted(containers)).toEqual(sorted(items));
          expect(validateBayPlan(containers)).toEqual([]);
          expect(new Set(containers.map((c) => c.id)).size).toBe(containers.length);
        });
      }
    }
  }

  it('vượt sức chứa: phần dư được báo, không tạo thêm hàng', () => {
    const items = generateCargo(bookings(600, 600, 600), 3);
    const { containers, unplaced } = autoStow(items, { strategy: 'port-tier' });
    expect(containers.length).toBe(containerCapacity());
    expect(containers.length + unplaced).toBe(1800);
    expect(containers.reduce((n, c) => n + (c.feet === 20 ? 1 : 2), 0)).toBeLessThanOrEqual(bayPlanCapacityTeu());
    expect(validateBayPlan(containers)).toEqual([]);
  });

  it('theo cảng: không có hàng bị đè, không để hầm trống dưới hàng boong', () => {
    const { containers } = autoStow(generateCargo(bookings(150, 160, 170), 21), { strategy: 'port-tier' });
    expect(overstowed(containers)).toEqual([]);
    expect(deckOverEmptyHold(containers)).toEqual([]);
  });
});

describe('xếp trong giới hạn an toàn', () => {
  const stow = (counts: [number, number, number], lo = 8, hi = 26, seed = 5) => {
    const items = generateCargo(bookings(...counts).map((b) => ({ ...b, minWeight: lo, maxWeight: hi })), seed);
    return { items, ...autoStow(items, { strategy: 'port-tier', withinLimits: true }) };
  };
  it.each([[[300, 300, 300], 8, 26], [[250, 250, 250], 24, 30], [[100, 100, 100], 20, 30]] as const)('%j, %i–%i t: không quá tải chồng, không che tầm nhìn', (counts, lo, hi) => {
    const { items, containers, unplaced } = stow([...counts], lo, hi);
    expect(containers.length + unplaced).toBe(items.length);
    expect(validateBayPlan(containers)).toEqual([]);
    expect(overstowed(containers)).toEqual([]);
    expect(overloaded(containers)).toEqual([]);
    [3, 3, 3, 2, 2, 2, 2, 1].forEach((tiers, bay) =>
      expect(containers.every((c) => c.zone === 'hold' || c.bay !== bay || c.tier < tiers)).toBe(true));
  });
  it('mỗi cảng một dải khối lượng thì không có container nặng nằm trên container nhẹ', () => {
    const items = generateCargo([{ port: 'danang', count: 150, minWeight: 8, maxWeight: 12 }, { port: 'haiphong', count: 150, minWeight: 13, maxWeight: 17 }, { port: 'hongkong', count: 150, minWeight: 18, maxWeight: 23 }], 5);
    expect(heavyOverLight(autoStow(items, { strategy: 'port-tier', withinLimits: true }).containers)).toBeLessThan(items.length * 0.02);
  });
});

describe('bài học và thao tác', () => {
  const start = reducer(reducer(undefined, { type: 'init' }), setCraneSpeed(0));
  const count = (id: string) => LESSONS.find((l) => l.id === id)!.build().containers.length;

  it('mở phần mềm với tàu dằn, chưa có hàng', () => expect(start.containers).toEqual([]));

  it('số container đúng đề bài', () => {
    expect(count('practical-plan')).toBe(737);
    expect(count('standard')).toBe(590);
  });

  it('chạy lại xếp tự động sau bài 11 vẫn đủ số container', () => {
    let state = reducer(start, applyLesson('practical-plan'));
    state = reducer(reducer(state, runAutoStow()), runAutoStow());
    expect(state.containers.length).toBe(737);
    expect(overstowed(state.containers)).toEqual([]);
    expect(reducer(state, undo()).containers.length).toBe(737);
  });

  for (const id of ['voyage', 'practical-plan', 'standard']) {
    it(`dỡ lần lượt ba cảng: ${id}`, () => {
      let state = reducer(start, applyLesson(id));
      let left = state.containers.length;
      for (const port of ['danang', 'haiphong', 'hongkong'] as const) {
        left -= state.containers.filter((c) => c.port === port).length;
        state = reducer(state, dischargePort(port));
        expect(state.containers.length).toBe(left);
        expect(validateBayPlan(state.containers)).toEqual([]);
      }
      expect(left).toBe(0);
    });
  }
});
