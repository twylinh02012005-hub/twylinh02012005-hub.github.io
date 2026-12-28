import { describe, expect, it } from 'vitest';
import { cargoGzCurve, weatherCriterion } from '../loadingStability';
import { buildScenario, SCENARIOS, type ScenarioId } from '../scenarios';
import { computeKnCurve } from '../stabilityCurves';
import { evaluate, stations } from './helpers';

/** [hệ số hàng boong, K], ghi lại khi diện tích chồng hàng còn được tìm theo nhãn hiển thị. */
const RECORDED: Record<ScenarioId, [number, number]> = {
  ballast: [1, 0.9817142857142857],
  good: [0.878232380952381, 0.8621732745578231],
  deadweight: [0.9188215873015873, 0.9020202782766439],
  cubic: [0.8714675132275133, 0.855532107271353],
  partial: [0.9458810582010582, 0.9285849474225245],
  nearfull: [0.8714675132275133, 0.855532107271353],
  multiport: [0.9188215873015873, 0.9020202782766439],
  topheavy: [0.878232380952381, 0.8621732745578231],
  list: [0.8647026455026455, 0.8488909399848829],
  head: [0.878232380952381, 0.8621732745578231],
  hog: [0.8917621164021164, 0.8754556091307634],
  vis: [0.82, 0.8050057142857142],
  fsm: [0.8849972486772487, 0.8688144418442932],
};

describe('hệ số K theo hàng trên boong', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s: không đổi so với trước', (id) => {
    const { weather } = evaluate(buildScenario(id));
    expect(weather.kCargoFactor).toBeCloseTo(RECORDED[id][0], 12);
    expect(weather.k).toBeCloseTo(RECORDED[id][1], 12);
  });

  it('đổi nhãn hiển thị không đổi kết quả', () => {
    const { ops, weather } = evaluate(buildScenario('good'));
    const curve = cargoGzCurve(computeKnCurve(stations, ops.volume, ops.kgCorr), ops);
    const renamed = { ...ops, windItems: ops.windItems.map((item, i) => ({ ...item, label: `container ${i}` })) };
    expect(weatherCriterion(curve, renamed)).toEqual(weather);
  });
});
