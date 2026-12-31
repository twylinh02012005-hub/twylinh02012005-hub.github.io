import { describe, expect, it } from 'vitest';
import reducer, * as plan from '../../features/stowage/stowageSlice';
import { roughDraft } from '../draftLimit';
import { stowBase } from '../loadingStability';
import { buildScenario, SCENARIOS } from '../scenarios';
import { cargoZ, LPP, PORTS } from '../stowage';
import { evaluate } from './helpers';

const init = () => reducer(undefined, { type: 'init' });
const DISCHARGE = PORTS.filter((p) => p.id !== 'other').map((p) => p.id);

it.each(SCENARIOS.map(({ id }) => id))('mớn ước tính của "%s" khớp bản tính đầy đủ', (id) => {
  const setup = buildScenario(id);
  for (const share of [0, 0.5, 1]) for (const density of [1, 1.025]) {
    const containers = setup.containers.slice(0, Math.round(setup.containers.length * share));
    const { baseWeight, baseMomentL } = stowBase(setup.tankFills);
    const weight = containers.reduce((sum, c) => sum + c.weight, baseWeight);
    const moment = containers.reduce((sum, c) => sum + c.weight * (cargoZ(c) + LPP / 2), baseMomentL);
    const { ops } = evaluate({ ...setup, containers, density });
    const { mid, deepest } = roughDraft(weight, moment, density);
    expect(Math.abs(mid - ops.draftMid)).toBeLessThan(0.02);
    // Chúi nhiều thì hai cách tính lệch nhau hơn; chừng đó vẫn nhỏ so với mức chúi.
    expect(Math.abs(deepest - Math.max(ops.draftBow, ops.draftStern))).toBeLessThan(0.02 + 0.04 * Math.abs(ops.trimByStern));
  }
});

describe('xếp tự động không để tàu quá tải', () => {
  const stow = (count: number, minWeight: number, maxWeight: number, over: Partial<plan.StowageState> = {}) => {
    const bookings = DISCHARGE.map((port, i) => ({ port, count: Math.floor(count / 3) + Number(i < count % 3), minWeight, maxWeight }));
    const start = { ...init(), speed: 0 as const, bookings, ...over };
    return { start, state: reducer(start, plan.runAutoStow()) };
  };
  const empty = Object.fromEntries(Object.keys(init().tankFills!).map((id) => [id, 0]));
  const cases: [string, number, number, number, Partial<plan.StowageState>][] = [
    ['590 container 24–28 t, đủ nước dằn', 590, 24, 28, {}],
    ['590 container 24–28 t, không nước dằn', 590, 24, 28, { tankFills: empty, ballastFill: 0 }],
    ['590 container 24–28 t, nước ngọt', 590, 24, 28, { density: 1 }],
    ['590 container nặng nhất', 590, 30, 30.48, {}],
    ['bến cạn 7,5 m', 480, 14, 20, { berthDepth: 7.5 }],
  ];
  it.each(cases)('%s: bớt hàng để mớn không vượt giới hạn, và không bớt quá tay', (_name, count, min, max, over) => {
    const { start, state } = stow(count, min, max, over);
    const { ops, level } = evaluate(state);
    const limit = Math.min(8.6, state.berthDepth - 0.3);
    const deepest = Math.max(ops.draftBow, ops.draftStern);
    expect(deepest).toBeLessThanOrEqual(limit);
    expect(deepest).toBeGreaterThan(limit - 0.15);
    expect(['design-draft', 'sunk', 'berth', 'stack-load', 'restow'].map(level).filter((l) => l !== 'pass' && l !== undefined)).toEqual([]);
    expect(state.containers.length).toBeLessThan(count);
    expect(state.notice?.text).toMatch(/để lại \d+ container nặng nhất để mớn không vượt/);
    expect(Boolean(state.notice?.warning)).toBe(start.ballastFill > 0.05);
  });
  it('chưa tới giới hạn thì xếp hết như trước', () => {
    const { state } = stow(480, 8, 24);
    expect([state.containers.length, state.notice]).toEqual([480, null]);
  });
});
