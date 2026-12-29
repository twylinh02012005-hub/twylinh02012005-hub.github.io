import { Group, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { applyScenario, clearCargo, pauseCrane, seekCrane, setCraneSpeed, type CraneSpeed } from '../features/stowage/stowageSlice';
import { CraneCrew } from '../services/craneCrew';
import { buildPortScene } from '../services/port';
import { BAY_CENTERS, cargoZ } from '../services/stowage';
import { stepCrane, type Pace } from './crane';
import type { SceneBundle, ViewerOptions } from './types';

const stowage = () => store.getState().stowage;
const options = { ship: new Group(), deckYAt: () => 14, setLifted: () => {} } as unknown as ViewerOptions;

function play(speed: CraneSpeed, fps: number, seconds: number) {
  store.dispatch(clearCargo());
  store.dispatch(setCraneSpeed(speed));
  store.dispatch(applyScenario({ id: 'good', animate: true }));
  const bundle = { crew: new CraneCrew(buildPortScene()) } as unknown as SceneBundle;
  const pace: Pace = { crane: 1, traffic: 1, share: 0 };
  const step = (frames: number) => { for (let i = 0; i < frames; i += 1) stepCrane(bundle, store, options, pace, 1 / fps, true); };
  step(Math.round(seconds * fps));
  return { bundle, step, done: () => stowage().lift?.done.length ?? Infinity };
}

beforeEach(() => { store.dispatch(clearCargo()); });

describe('lượt cẩu chạy theo thời gian thật', () => {
  it.each([[16, 10], [64, 10]] as const)('%i×: máy vẽ 5 hay 60 khung hình/giây đều làm xong số container như nhau', (speed, seconds) => {
    const fast = play(speed, 60, seconds).done();
    const slow = play(speed, 5, seconds).done();
    expect(fast).toBeGreaterThan(20);
    expect(Math.abs(slow - fast)).toBeLessThanOrEqual(fast * 0.05 + 1);
  });
  it('64× nhanh gấp bốn 16×, dừng thì không làm thêm', () => {
    const { step, done } = play(64, 60, 10);
    expect(done()).toBeCloseTo((10 * 64 * 1.5) / 5.9, -1);
    store.dispatch(pauseCrane());
    const paused = done();
    step(120);
    expect(done()).toBe(paused);
  });
});

it('64×: hai cẩu chạy tới hai bay đang làm rồi đứng đó, không treo container nào', () => {
  const port = buildPortScene();
  const crew = new CraneCrew(port);
  play(64, 60, 0);
  const { queue, kind } = stowage().lift!;
  for (let i = 0; i < 600; i += 1) {
    const { landed } = crew.advance(0.4, 0.4, {
      queue, kind, running: true, grouped: true, epoch: 0,
      place: (c) => new Vector3(0, 10, cargoZ(c)), look: (c) => ({ color: '#fff', short: false, id: c.id }),
    });
    expect([landed, crew.lifted]).toEqual([[], []]);
  }
  port.group.updateMatrixWorld(true);
  const cranes: number[] = [];
  port.group.traverse((o) => { if (o.name === 'hanging-container') { cranes.push(o.getWorldPosition(new Vector3()).z); expect(o.visible).toBe(false); } });
  // Hai bay giữa tàu làm trước; cẩu đứng lệch về chỗ xe chờ nên không trùng hẳn tim bay.
  const bays = [3, 4].map((bay) => BAY_CENTERS[bay]);
  cranes.sort((x, y) => x - y).forEach((z, i) => expect(Math.abs(z - bays[i])).toBeLessThan(14));
});

it('tua lúc cẩu đang treo hàng: cẩu buông ra, chạy tiếp vẫn làm đủ và đúng thứ tự chồng', () => {
  const { bundle, step, done } = play(16, 60, 12);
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
