import { describe, expect, it } from 'vitest';
import { overstowed } from '../../services/autoStow';
import { validateBayPlan } from '../../services/bayValidation';
import { portFor, restowByPort } from '../../services/portOrder';
import { HOME_PORT, LOAD_PORTS, VOYAGE } from '../../services/route';
import { buildScenario, SCENARIOS } from '../../services/scenarios';
import { overloadedStacks, type CargoContainer, type PortId } from '../../services/stowage';
import { mulberry32 } from '../../utils/math';
import { findSlot } from './slotFinder';
import reducer, { applyScenario, loadAt, restowCargo, setCargoOptions, setCraneSpeed, setSelectedPort, undo, type StowageState } from './stowageSlice';

const base = reducer(reducer(undefined, { type: '@@INIT' }), setCraneSpeed(0));
const run = (state: StowageState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, state);
const loadOne = (state: StowageState): StowageState => { const slot = findSlot(state); return slot ? reducer(state, loadAt(slot)) : state; };
const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
  ({ id, bay: 3, row: 4, tier: 0, zone: 'hold', port: 'danang', weight: 14, shade: 0, feet: 40, ...over });

it('mọi cảng xếp đều đứng trước cảng dỡ đầu tiên trên tuyến', () => {
  expect(LOAD_PORTS).toContain(HOME_PORT);
  expect(VOYAGE).toBe('Port Klang → Singapore → Cái Mép → Cát Lái → Đà Nẵng → Hải Phòng → Hồng Kông');
});

describe('chọn cảng dỡ và chỗ xếp', () => {
  it('không chọn cảng: xếp tới khi đầy tàu mà không container nào bị đè, và đủ cả ba cảng', () => {
    let state = base;
    for (let count = -1; count !== state.containers.length;) { count = state.containers.length; state = loadOne(state); }
    expect(state.containers.length).toBeGreaterThan(300);
    expect(overstowed(state.containers)).toEqual([]);
    expect(new Set(state.containers.map((c) => c.port))).toEqual(new Set<PortId>(['danang', 'haiphong', 'hongkong']));
  }, 20_000);
  it('không chọn cảng: xếp thêm vào kịch bản thì theo cảng của tầng đó', () => {
    const { containers } = buildScenario('good');
    const deck = containers.filter((c) => c.zone === 'deck' && c.tier === 1);
    const place = { bay: 6, row: 1, zone: 'deck', tier: 2, feet: 40 } as const;
    expect(portFor(containers, place)).toBe('danang');
    expect(portFor(containers.filter((c) => c !== deck[0]), { ...deck[0] })).toBe(deck[0].port);
    // Dưới có hàng dỡ đầu tiên thì phía trên cũng phải là hàng dỡ đầu tiên.
    expect(portFor([box(1), box(2, { bay: 5, tier: 1, port: 'hongkong' })], { ...box(3), tier: 1 })).toBe('danang');
  });
  it('chọn cảng nào cũng tránh chỗ đè lên hàng dỡ trước khi còn chỗ khác', () => {
    const random = mulberry32(5);
    const ports: PortId[] = ['danang', 'haiphong', 'hongkong'];
    let state = base;
    for (let i = 0; i < 120; i += 1) state = loadOne(reducer(state, setSelectedPort(ports[Math.floor(random() * 3)])));
    expect(state.containers).toHaveLength(120);
    expect(overstowed(state.containers)).toEqual([]);
  });
  it('đành phải đè thì báo số container và cách sửa', () => {
    const state = run(base, applyScenario({ id: 'good', animate: false }), setSelectedPort('hongkong'), setCargoOptions({ placement: 'deck' }));
    const next = loadOne(state);
    expect(next.containers).toHaveLength(state.containers.length + 1);
    expect(next.notice).toMatchObject({ text: expect.stringMatching(/Hồng Kông đang nằm trên \d+ container/), warning: expect.stringContaining('Sắp xếp lại') });
    const fixed = reducer(next, restowCargo());
    expect(overstowed(fixed.containers).length).toBeLessThan(overstowed(next.containers).length);
    expect(reducer(fixed, undo()).containers).toEqual(next.containers);
  });
});

describe('sắp xếp lại theo cảng dỡ', () => {
  const identity = (items: CargoContainer[]) => items.map(({ id, weight, port, feet, bay }) => [id, weight, port, feet, bay]).sort((a, b) => Number(a[0]) - Number(b[0]));
  it.each(SCENARIOS.filter((s) => s.id !== 'ballast').map((s) => s.id))('%s bị xáo cảng: bớt hàng bị đè, giữ nguyên hàng của từng bay, sơ đồ vẫn hợp lệ', (id) => {
    const random = mulberry32(3);
    const { containers } = buildScenario(id);
    const mixed = containers.map((c) => ({ ...c, port: random() < 0.15 ? (['danang', 'haiphong', 'hongkong'] as const)[Math.floor(random() * 3)] : c.port }));
    const before = overstowed(mixed).length;
    const result = restowByPort(mixed)!;
    expect(before).toBeGreaterThan(0);
    expect(overstowed(result.containers)).toHaveLength(result.left);
    expect(result.left).toBeLessThan(before * 0.2);
    expect(identity(result.containers)).toEqual(identity(mixed));
    expect(validateBayPlan(result.containers)).toEqual([]);
    expect(overloadedStacks(result.containers).length).toBeLessThanOrEqual(overloadedStacks(mixed).length);
  });
  it('hàng đã đúng thứ tự thì để yên', () => {
    expect(restowByPort(buildScenario('good').containers)).toBeNull();
    const state = run(base, applyScenario({ id: 'good', animate: false }));
    const next = reducer(state, restowCargo());
    expect(next.containers).toEqual(state.containers);
    expect(next.notice?.text).toBe('Hàng đã đúng thứ tự cảng dỡ.');
  });
});
