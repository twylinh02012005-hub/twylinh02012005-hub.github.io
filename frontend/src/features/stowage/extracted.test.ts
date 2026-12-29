import { describe, expect, it } from 'vitest';
import { buildScenario } from '../../services/scenarios';
import type { CargoContainer } from '../../services/stowage';
import { pressBaySlot } from './bayClick';
import { scenarioDrift } from './scenarioDrift';
import { findSlot, noSlotReason } from './slotFinder';
import reducer, { loadAt, setCraneSpeed, type StowageState } from './stowageSlice';

const base = reducer(reducer(undefined, { type: '@@INIT' }), setCraneSpeed(0));
const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', weight: 14, shade: 0, feet: 40, ...over });
const withCargo = (containers: CargoContainer[], over: Partial<StowageState> = {}): StowageState => ({ ...base, containers, ...over });

describe('tìm chồng để xếp container kế tiếp', () => {
  it('tự động thì xếp hầm trước, gần giữa tàu', () => {
    const slot = findSlot(withCargo([]))!;
    expect(slot.zone).toBe('hold');
    expect([4, 5]).toContain(slot.row);
    expect([3, 4]).toContain(slot.bay);
  });

  it('chọn chồng thấp trước chồng cao', () => {
    const state = withCargo([box(1)], { placement: 'deck' });
    expect(findSlot(state)).not.toMatchObject({ bay: 3, row: 4 });
  });

  it('chỉ chọn trong vùng người dùng đặt và nêu đúng lý do khi hết chỗ', () => {
    expect(findSlot(withCargo([], { placement: 'deck' }))?.zone).toBe('deck');
    const covered = withCargo(Array.from({ length: 12 }, (_, bay) => box(bay + 1, { bay })), { placement: 'hold' });
    expect(findSlot(covered)).toBeNull();
    expect(noSlotReason(covered)).toContain('nắp hầm chặn');
    expect(noSlotReason(withCargo([], { placement: 'deck' }))).toContain('Không còn vị trí');
  });

  it('xếp liên tục tới khi hết chỗ: mỗi lần tìm được chỗ thì reducer đều nhận', () => {
    let state = withCargo([]);
    for (let slot = findSlot(state); slot; slot = findSlot(state)) {
      const next = reducer(state, loadAt(slot));
      expect(next.containers.length).toBe(state.containers.length + 1);
      state = next;
    }
    expect(state.containers.length).toBeGreaterThan(300);
  }, 20_000);
});

describe('so hàng trên tàu với kịch bản gốc', () => {
  const setup = buildScenario('good');
  const loaded = { ...setup, containers: [...setup.containers] };

  it('giống hệt thì không ghi chú, kể cả khi thứ tự và số hiệu khác', () => {
    expect(scenarioDrift(setup, loaded)).toBe('');
    expect(scenarioDrift(setup, { ...loaded, containers: setup.containers.map((c, i) => ({ ...c, id: 9000 + i })).reverse() })).toBe('');
  });

  it('chỉ nạp một vùng thì ghi đúng vùng đó', () => {
    for (const zone of ['hold', 'deck'] as const) {
      expect(scenarioDrift(setup, { ...loaded, containers: setup.containers.filter((c) => c.zone === zone) })).toBe(zone);
    }
  });

  it('đổi hàng, két hoặc tỷ trọng đều là đã điều chỉnh', () => {
    expect(scenarioDrift(setup, { ...loaded, containers: setup.containers.slice(1) })).toBe('edited');
    expect(scenarioDrift(setup, { ...loaded, density: 1 })).toBe('edited');
    const [id] = Object.keys(setup.tankFills);
    expect(scenarioDrift(setup, { ...loaded, tankFills: { ...setup.tankFills, [id]: setup.tankFills[id] > 0.5 ? 0 : 1 } })).toBe('edited');
  });
});

describe('bấm ô trên sơ đồ bay', () => {
  const slot = { bay: 3, half: 'bow', row: 4, zone: 'deck', tier: 0 } as const;

  it('ô trống: xếp đúng tầng thì nhận, sai tầng thì giải thích', () => {
    expect(pressBaySlot(withCargo([]), 'add', slot)).toEqual({ type: 'load', weight: undefined });
    expect(pressBaySlot(withCargo([]), 'add', { ...slot, tier: 1 }).type).toBe('refuse');
    expect(pressBaySlot(withCargo([], { randomWeight: true }), 'add', slot)).toMatchObject({ type: 'load', weight: expect.any(Number) });
  });

  it('ô trống ngoài vùng đang chọn thì từ chối', () => {
    expect(pressBaySlot(withCargo([], { placement: 'hold' }), 'add', slot)).toMatchObject({ type: 'refuse', reason: expect.stringContaining('hầm') });
  });

  it('chế độ xem hoặc dỡ thì bấm ô trống không làm gì', () => {
    for (const action of ['select', 'remove'] as const) expect(pressBaySlot(withCargo([]), action, slot)).toEqual({ type: 'none' });
  });

  it('dỡ: container trên cùng thì dỡ, container bị đè thì chỉ chọn và giải thích', () => {
    const [under, over] = [box(1), box(2, { tier: 1 })];
    const state = withCargo([under, over]);
    expect(pressBaySlot(state, 'remove', { ...slot, tier: 1 }, over)).toEqual({ type: 'select', id: 2, then: { type: 'discharge' } });
    expect(pressBaySlot(state, 'remove', slot, under)).toMatchObject({ type: 'select', id: 1, then: { type: 'refuse' } });
  });

  it('chuyển: phải chọn container trước, cùng vùng, và đúng đỉnh chồng', () => {
    const state = withCargo([box(1)]);
    const target = { ...slot, row: 6 };
    expect(pressBaySlot(state, 'move', target).type).toBe('refuse');
    const chosen = { ...state, selectedId: 1 };
    expect(pressBaySlot(chosen, 'move', target)).toEqual({ type: 'move', id: 1 });
    expect(pressBaySlot(chosen, 'move', { ...target, tier: 2 }).type).toBe('refuse');
    expect(pressBaySlot(chosen, 'move', { ...target, zone: 'hold' })).toMatchObject({ reason: expect.stringContaining('cùng vùng') });
  });

  it('container đang chờ cẩu thì không thao tác được', () => {
    const waiting = box(5);
    const state = withCargo([], { lift: { done: [], queue: [waiting], epoch: 0, total: 1, paused: false, kind: 'load' } });
    expect(pressBaySlot(state, 'remove', slot, waiting)).toMatchObject({ type: 'refuse', reason: expect.stringContaining('chờ cẩu') });
  });
});
