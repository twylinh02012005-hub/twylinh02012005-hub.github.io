import { Group } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { applyScenario, clearCargo, pauseCrane, planClick, seekCrane, setCraneSpeed, setPlanMode, type CraneSpeed } from '../features/stowage/stowageSlice';
import { cargoPerSecond } from '../services/cranePace';
import { CraneCrew } from '../services/craneCrew';
import { buildPortScene } from '../services/port';
import { stepCrane, type Pace } from './crane';
import type { SceneBundle, ViewerOptions } from './types';

const stowage = () => store.getState().stowage;
const options = { ship: new Group(), deckYAt: () => 14, setLifted: () => {} } as unknown as ViewerOptions;

function play(speed: CraneSpeed, fps: number, seconds: number) {
  store.dispatch(clearCargo());
  store.dispatch(setCraneSpeed(speed));
  store.dispatch(applyScenario({ id: 'good', animate: true }));
  const bundle = { crew: new CraneCrew(buildPortScene()) } as unknown as SceneBundle;
  const pace: Pace = { crane: 1, traffic: 1 };
  const step = (frames: number) => { for (let i = 0; i < frames; i += 1) stepCrane(bundle, store, options, pace, 1 / fps, true); };
  step(Math.round(seconds * fps));
  return { bundle, step, done: () => stowage().lift?.done.length ?? Infinity };
}

beforeEach(() => { store.dispatch(clearCargo()); });

describe('lượt cẩu chạy theo thời gian thật', () => {
  it.each([[10, 12], [20, 10]] as const)('%i×: máy vẽ 5 hay 60 khung hình/giây đều làm xong số container như nhau', (speed, seconds) => {
    const fast = play(speed, 60, seconds).done();
    const slow = play(speed, 5, seconds).done();
    expect(fast).toBeGreaterThan(20);
    expect(Math.abs(slow - fast)).toBeLessThanOrEqual(fast * 0.05 + 1);
  });
  it('20× làm đúng nhịp ước tính và vẫn gắp từng container, dừng thì không làm thêm', () => {
    const { bundle, step, done } = play(20, 60, 10);
    expect(Math.abs(done() - 10 * cargoPerSecond(20, true))).toBeLessThan(8);
    let carried = 0;
    for (let i = 0; i < 60; i += 1) { step(1); if (bundle.crew.lifted.length) carried += 1; }
    expect(carried).toBeGreaterThan(20);
    store.dispatch(pauseCrane());
    const paused = done();
    step(120);
    expect(done()).toBe(paused);
  });
});

it('bấm liên tiếp nhiều ô để dỡ: cẩu gắp đủ từng container đã bấm', () => {
  const { bundle, step } = play(5, 60, 0);
  store.dispatch(setCraneSpeed(0));
  store.dispatch(setCraneSpeed(5));
  store.dispatch(setPlanMode('remove'));
  const before = stowage().containers.length;
  for (const bay of [3, 3, 5]) store.dispatch(planClick({ bay, row: 4 }));
  expect(stowage().containers).toHaveLength(before);
  expect(stowage().lift).toMatchObject({ kind: 'discharge', total: 3 });
  const carried = new Set<number>();
  for (let i = 0; i < 60 * 30 && stowage().lift; i += 1) { step(1); bundle.crew.lifted.forEach((c) => carried.add(c.id)); }
  expect(stowage().lift).toBeNull();
  expect(stowage().containers).toHaveLength(before - 3);
  expect(carried.size).toBe(3);
});

it('tua lúc cẩu đang treo hàng: cẩu buông ra, chạy tiếp vẫn làm đủ và đúng thứ tự chồng', () => {
  const { bundle, step, done } = play(10, 60, 16);
  for (let i = 0; i < 200 && !bundle.crew.lifted.length; i += 1) step(1);
  expect(bundle.crew.lifted.length).toBeGreaterThan(0);
  store.dispatch(seekCrane(5));
  step(1);
  expect(bundle.crew.lifted).toEqual([]);
  expect(done()).toBe(5);
  store.dispatch(pauseCrane());
  step(60 * 20);
  expect(done()).toBeGreaterThan(20);
  const { done: landed } = stowage().lift!;
  landed.forEach((c, i) => {
    const below = landed.findIndex((d) => d.bay === c.bay && d.row === c.row && d.zone === c.zone && d.tier === c.tier - 1);
    expect(below).toBeLessThan(i);
  });
});
