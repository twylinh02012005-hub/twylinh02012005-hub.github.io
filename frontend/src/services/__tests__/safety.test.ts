import { describe, expect, it } from 'vitest';
import { bayPlanCapacityTeu, containerCapacity, deckOverEmptyHold, generateCargo, heavyOverLight, meanTeuWeight, overstowed } from '../autoStow';
import { validateBayPlan } from '../bayValidation';
import { computeLoadingStability } from '../loadingStability';
import reducer, { applyScenario, landCargo, runAutoStow, setBookings, setCraneSpeed } from '../../features/stowage/stowageSlice';
import { overloaded } from './loads';
import { LESSONS } from '../lessons';
import { buildScenario, SCENARIOS, scenarioWarning, type ScenarioId } from '../scenarios';
import {
  BAY_CENTERS, cargoZ, CONT_40, holdSlotFits, occupies, rowCenterX, rowsForBay, rowsForTier, type CargoContainer,
} from '../stowage';
import { buildFeederHull, FEEDER_DESIGN_DRAFT, FEEDER_LPP, PROPELLER_TOP } from '../containerShip';
import { adjustBallast } from '../tanks';
import { polygonProperties } from '../hydrostatics';
import { areaBelow, clipBelow } from '../stabilityCurves';
import { evaluate, limits, stations, table } from './helpers';

const results = Object.fromEntries(SCENARIOS.map((s) => [s.id, evaluate(buildScenario(s.id))])) as Record<ScenarioId, ReturnType<typeof evaluate>>;
const lesson = (id: string) => evaluate(LESSONS.find((l) => l.id === id)!.build());

describe('phương án chuẩn', () => {
  it('đạt mọi điều kiện nghiệm thu', () => {
    const { ops, criteria, weather, strength, blind, safety } = results.good;
    const { containers } = buildScenario('good');
    expect(safety.level).toBe('pass');
    expect(Math.max(ops.draftBow, ops.draftStern)).toBeLessThanOrEqual(8.5);
    expect(Math.abs(ops.heelDeg)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(ops.trimByStern)).toBeLessThanOrEqual(1);
    expect(criteria.filter((c) => c.pass)).toHaveLength(6);
    expect(weather.pass).toBe(true);
    expect(blind).toBeLessThanOrEqual(300);
    expect(strength.governing!.usage).toBeLessThanOrEqual(0.9);
    expect(overstowed(containers)).toEqual([]);
    expect(heavyOverLight(containers)).toBe(0);
  });
  it('két lưng chừng: trượt tiêu chí; bơm đầy két đáy, bơm cạn két khác thì cùng lô hàng đạt mọi mục', () => {
    const slack = buildScenario('fsm');
    const tankFills = Object.fromEntries(Object.entries(slack.tankFills).map(([id, fill]) =>
      [id, /^db/.test(id) ? 1 : /^(sb-|wing|forepeak|aftpeak)/.test(id) ? 0 : fill]));
    const pressed = evaluate({ ...slack, tankFills });
    expect(results.fsm.ops.fsc).toBeGreaterThan(0.5);
    expect(pressed.ops.fsc).toBeLessThan(0.1);
    expect(pressed.safety.checks.filter((c) => c.level !== 'pass')).toEqual([]);
  });
});

/** Dỡ bớt hàng mà chưa bơm dằn thì được nhắc bơm trước khi rời bến; mọi mục khác vẫn phải đạt. */
const notes = ({ safety }: ReturnType<typeof evaluate>, loaded: boolean) =>
  safety.checks.filter((c) => c.level !== 'pass' && (loaded || c.group !== 'departure'));

const right = SCENARIOS.filter((s) => !scenarioWarning(s.id));

describe('mọi kịch bản không ghi Sai là phương án dùng được', () => {
  it.each(right.map((s) => s.id))('%s: xếp đúng cách và đạt mọi mục, kể cả sau khi dỡ từng cảng', (id) => {
    const setup = buildScenario(id);
    let { containers } = setup;
    expect(validateBayPlan(containers)).toEqual([]);
    expect(overstowed(containers)).toEqual([]);
    expect(heavyOverLight(containers)).toBe(0);
    expect(deckOverEmptyHold(containers)).toEqual([]);
    const mean = meanTeuWeight(containers);
    if (mean) expect(mean.deck).toBeLessThan(mean.hold);
    for (const port of [null, 'danang', 'haiphong', 'hongkong']) {
      containers = containers.filter((c) => c.port !== port);
      expect(notes(evaluate({ ...setup, containers }), !port)).toEqual([]);
    }
    expect(containers).toEqual([]);
  });
  it.each(right.map((s) => s.id))('%s: trong lúc cẩu xếp, tàu không mất ổn định, không quá mớn, không nghiêng quá 3°', (id) => {
    const setup = buildScenario(id);
    let state = reducer(undefined, applyScenario({ id, animate: true }));
    const { deckYAt } = buildFeederHull();
    while (state.lift) {
      for (let i = 0; i < 12; i += 1) state = reducer(state, landCargo());
      const ops = computeLoadingStability(table, state.containers, deckYAt, setup.tankFills, setup.density)!;
      expect(ops.gm).toBeGreaterThan(0.15);
      expect(Math.abs(ops.heelDeg)).toBeLessThan(3);
      expect(Math.max(ops.draftBow, ops.draftStern)).toBeLessThan(FEEDER_DESIGN_DRAFT);
    }
  }, 60_000);
  it('tên và số liệu trong phần giới thiệu đúng với phương án', () => {
    const perTeu = (id: ScenarioId) => results[id].ops.cargoWeight / results[id].ops.cargoTeu;
    expect(perTeu('deadweight')).toBeCloseTo(18, 0);
    expect(perTeu('cubic')).toBeCloseTo(5, 0);
    expect(results.deadweight.ops.cargoTeu / bayPlanCapacityTeu()).toBeCloseTo(2 / 3, 1);
    expect(results.nearfull.ops.draftMid).toBeCloseTo(8, 0);
    expect(buildScenario('partial').containers.every((c) => c.tier < (c.zone === 'hold' ? 3 : 1))).toBe(true);
  });
});

it.each([[60, 8, 24], [120, 8, 24], [200, 8, 24], [235, 8, 24], [300, 8, 14]])('xếp tự động 3 × %i container, %i–%i t: đạt mọi mục, không đè hàng, ít nặng trên nhẹ', (count, minWeight, maxWeight) => {
  const bookings = (['danang', 'haiphong', 'hongkong'] as const).map((port) => ({ port, count, minWeight, maxWeight }));
  const s = [setCraneSpeed(0), setBookings(bookings), runAutoStow()].reduce(reducer, reducer(undefined, { type: 'init' }));
  const { safety, ops } = evaluate(s);
  expect(safety.checks.filter((c) => c.level !== 'pass')).toEqual([]);
  expect(Math.abs(ops.trimByStern)).toBeLessThan(1);
  expect(overstowed(s.containers)).toEqual([]);
  expect(overloaded(s.containers)).toEqual([]);
  expect(heavyOverLight(s.containers)).toBeLessThan(s.containers.length * 0.08);
  const cargo = (items: { port: string; weight: number }[]) => items.map((c) => c.port + c.weight).sort();
  if (s.containers.length === count * 3) expect(cargo(s.containers)).toEqual(cargo(generateCargo(bookings, s.cargoSeed)));
});

describe('phương án sai: tên có chữ Sai và có cảnh báo', () => {
  it.each([
    ['topheavy', ['imo', 'weather', 'heel']], ['list', ['heel']], ['head', ['trim', 'design-draft', 'propeller']],
    ['hog', ['bending']], ['vis', ['visibility']], ['fsm', ['imo']],
  ] as const)('%s → chỉ %s', (id, checks) => {
    expect(results[id].safety.level).toBe('fail');
    expect(results[id].safety.checks.filter((c) => c.level !== 'pass').map((c) => c.id)).toEqual([...checks]);
    expect(scenarioWarning(id)).toBeTruthy();
    // Cảnh báo nằm ở khung Kịch bản và bảng bên phải, không hiện thêm thông báo ở đáy màn hình.
    expect(reducer(undefined, applyScenario({ id, animate: false })).notice).toBeNull();
  });
  it('chỉ phương án trọng tâm cao có GM âm và trượt mọi tiêu chí ổn định', () => {
    for (const { id } of SCENARIOS) expect([id, results[id].ops.gm < 0]).toEqual([id, id === 'topheavy']);
    const { criteria, gzCriteria, weather } = results.topheavy;
    expect([...criteria, ...gzCriteria].filter((c) => c.pass).map((c) => c.id)).toEqual([]);
    expect(weather.pass).toBe(false);
  });
  it.each(['list', 'head', 'hog', 'vis'] as const)('%s: ổn định vẫn đạt, chỉ sai ở lỗi của mình', (id) => {
    expect(results[id].criteria.every((c) => c.pass) && results[id].weather.pass).toBe(true);
  });
  it('két lưng chừng: GM dương nhưng dưới 0,15 m, chỉ trượt vì mặt thoáng', () => {
    const { gm, fsc } = results.fsm.ops;
    expect(gm).toBeGreaterThan(0);
    expect(gm).toBeLessThan(0.15);
    expect(gm + fsc).toBeGreaterThan(0.5);
  });
  it('hai phương án sai về tư thế giữ đúng lỗi của mình', () => {
    expect(results.list.ops.heelDeg).toBeGreaterThan(3);
    expect(results.head.ops.draftBow - results.head.ops.draftStern).toBeGreaterThan(3);
  });
  it('danh sách bài học và danh sách kịch bản có cùng các phương án sai', () => {
    const wrongLessons = LESSONS.filter((l) => l.wrong);
    const wrongScenarios = SCENARIOS.filter((s) => scenarioWarning(s.id));
    expect(wrongLessons.map((l) => l.title.replace(/^Bài \d+ — /, ''))).toEqual(wrongScenarios.map((s) => s.title));
    wrongLessons.forEach((l, i) => expect(l.build().containers).toEqual(buildScenario(wrongScenarios[i].id).containers));
  });
  it('chữ Sai chỉ có ở phương án sai', () => {
    for (const s of SCENARIOS) expect([s.id, s.title.startsWith('Sai:')]).toEqual([s.id, results[s.id].safety.level === 'fail']);
    for (const l of LESSONS) expect([l.id, / — Sai:/.test(l.title)]).toEqual([l.id, !!l.wrong]);
    for (const l of LESSONS.filter((x) => !x.wrong)) expect([l.id, evaluate(l.build()).safety.level]).not.toEqual([l.id, 'fail']);
  });
});

describe('trạng thái sai bị báo đúng lý do', () => {
  const good = buildScenario('good');
  const change = (edit: (c: CargoContainer) => CargoContainer | null) =>
    evaluate({ ...good, containers: good.containers.map(edit).filter((c): c is CargoContainer => !!c) });
  it('nặng trên boong, hầm nhẹ: GM âm, báo mất ổn định thay cho góc nghiêng', () => {
    const r = change((c) => ({ ...c, weight: c.zone === 'deck' ? c.weight * 3 : c.weight * 0.2 }));
    expect(r.ops.gm).toBeLessThan(0);
    expect([r.level('imo'), r.level('weather'), r.level('heel')]).toEqual(['fail', 'fail', 'fail']);
    expect(r.safety.checks.find((c) => c.id === 'heel')!.message).toMatch(/Mất ổn định/);
    expect(results.good.level('heel')).toBe('pass');
  });
  it('hàng boong dồn một mạn: nghiêng', () =>
    expect(change((c) => (c.zone === 'deck' && rowCenterX(c.row) < 0 ? null : c)).level('heel')).toBe('fail'));
  it('hàng dồn về mũi: chúi mũi', () => expect(change((c) => (c.bay < 4 ? null : c)).level('trim')).toBe('warn'));
  it('hàng dồn hai đầu: mômen vồng vượt giới hạn', () => {
    const r = change((c) => (c.bay > 1 && c.bay < 6 ? null : { ...c, weight: c.weight * 2 }));
    expect(r.level('bending')).toBe('fail');
    expect(r.strength.maxMoment.value).toBeGreaterThan(limits.hog);
  });
  it('hàng boong nâng thêm hai tầng: che tầm nhìn', () =>
    expect(change((c) => (c.zone === 'deck' ? { ...c, tier: c.tier + 2 } : c)).level('visibility')).toBe('fail'));
  it('thêm tải: vượt mớn thiết kế', () =>
    expect(change((c) => ({ ...c, weight: c.weight * 1.6 })).level('design-draft')).toBe('fail'));
});

describe('bài học Sai: làm theo phần nhiệm vụ thì hết lỗi', () => {
  const setup = (id: string) => LESSONS.find((l) => l.id === id)!.build();
  const afterDanang = (id: string) => {
    const s = setup(id);
    return evaluate({ ...s, containers: s.containers.filter((c) => c.port !== 'danang') });
  };
  const withTanks = (id: string, fills: Record<string, number>) => {
    const s = setup(id);
    return evaluate({ ...s, tankFills: { ...s.tankFills, ...fills } });
  };
  it.each(['heavy-top', 'list', 'vis'])('%s: dỡ hàng Đà Nẵng thì không còn mục không đạt', (id) => {
    const { safety, ops } = afterDanang(id);
    expect(safety.checks.filter((c) => c.level === 'fail')).toEqual([]);
    expect(Math.abs(ops.tcg)).toBeLessThan(0.01);
  });
  it('trim: rút két mũi thì mớn mũi hết vượt; đổi thêm két đáy hầm 1 sang hầm 4 thì giảm chúi tiếp', () => {
    const drained = withTanks('trim', { forepeak: 0 });
    expect(drained.level('design-draft')).toBe('pass');
    expect(drained.level('trim')).toBe('warn');
    const shifted = withTanks('trim', { forepeak: 0, db1: 0, db4: 1 });
    expect(shifted.ops.trimByStern).toBeGreaterThan(drained.ops.trimByStern + 1.5);
    expect(shifted.level('trim')).toBe('warn');
  });
  it('hog: rút két mũi và két lái thì mômen về dưới giới hạn, dỡ Đà Nẵng thì không', () => {
    expect(withTanks('hog', { forepeak: 0, aftpeak: 0 }).level('bending')).toBe('pass');
    expect(afterDanang('hog').level('bending')).toBe('fail');
  });
});

describe('tàu chạy dằn, chưa có hàng', () => {
  const { ops, safety, strength } = results.ballast;
  it('chân vịt ngập hết, chúi lái dưới 1,5% Lpp, đạt mọi mục', () => {
    expect(ops.draftStern).toBeGreaterThan(PROPELLER_TOP);
    expect(ops.trimByStern).toBeGreaterThan(0);
    expect(ops.trimByStern).toBeLessThan(0.015 * FEEDER_LPP);
    expect(strength.governing!.usage).toBeLessThan(0.9);
    expect(safety.checks.filter((c) => c.level !== 'pass')).toEqual([]);
  });
  it('tàu rỗng, không dằn: chỉ có lưu ý rời bến; dồn dằn về lái thì chúi lái nhiều hơn nữa', () => {
    const setup = buildScenario('ballast');
    const fills = (aft: number) => Object.fromEntries(Object.keys(setup.tankFills).map((id) => [id, id === 'aftpeak' ? aft : /^(db|sb|wing|fore)/.test(id) ? 0 : setup.tankFills[id]]));
    const empty = evaluate({ ...setup, tankFills: fills(0) });
    expect(empty.safety.level).toBe('warn');
    expect(notes(empty, true).map((c) => c.id)).toEqual(['stern-trim', 'propeller', 'light-draft']);
    expect(notes(empty, false)).toEqual([]);
    expect(evaluate({ ...setup, tankFills: fills(1) }).ops.trimByStern).toBeGreaterThan(empty.ops.trimByStern);
  });
  it('mớn khớp với tích phân trực tiếp trên vỏ 3D', () => {
    const hull = buildFeederHull();
    const water = (z: number) => ops.draftMid + ops.tanTrim * (z + FEEDER_LPP / 2 - ops.lcfFromAP);
    let volume = 0;
    let moment = 0;
    for (let z = -74.5; z < 78.4; z += 1) {
      for (let y = 0.05; y < water(z); y += 0.1) {
        const dv = 2 * hull.sectionAt(z, y).halfBreadth * 0.1;
        volume += dv;
        moment += dv * (z + FEEDER_LPP / 2);
      }
    }
    expect(Math.abs((volume * 1.025) / ops.displacement - 1)).toBeLessThan(0.04);
    expect(Math.abs(moment / volume - ops.lcgFromAP)).toBeLessThan(0.4);
  });
});

it.each(['standard', 'fresh-water', 'voyage'])('bài %s: đạt mọi mục, kể cả sau khi dỡ từng cảng', (id) => {
  const setup = LESSONS.find((l) => l.id === id)!.build();
  let { containers } = setup;
  for (const port of [null, 'danang', 'haiphong', 'hongkong']) {
    containers = containers.filter((c) => c.port !== port);
    expect(notes(evaluate({ ...setup, containers }), !port)).toEqual([]);
  }
  expect(containers).toEqual([]);
});

it('bài 2: gần như không chúi', () => expect(Math.abs(lesson('standard').ops.trimByStern)).toBeLessThan(0.3));

it('bài 10: bơm dằn lên 70% sau khi dỡ hết thì mũi chìm thêm và chân vịt vẫn ngập', () => {
  const setup = LESSONS.find((l) => l.id === 'voyage')!.build();
  const empty = evaluate({ ...setup, containers: [] }).ops;
  const { ops, safety } = evaluate({ ...setup, containers: [], tankFills: adjustBallast(setup.tankFills!, 0.7) });
  expect(ops.draftBow).toBeGreaterThan(empty.draftBow + 1.5);
  expect(ops.draftStern).toBeGreaterThan(PROPELLER_TOP);
  expect(Math.max(ops.draftBow, ops.draftStern)).toBeLessThan(FEEDER_DESIGN_DRAFT);
  expect(safety.level).toBe('pass');
});

/** Số ô trống trong một tầng, tính trên cả hai nửa bay. */
function gaps(containers: CargoContainer[], bay: number, zone: 'hold' | 'deck', tier: number): number {
  let empty = 0;
  for (const half of ['bow', 'stern'] as const) {
    const [first, last] = rowsForBay(bay, zone);
    for (let row = first; row <= last; row += 1) {
      if (zone === 'hold' && !holdSlotFits(bay, row, tier, half)) continue;
      if (!containers.some((c) => c.bay === bay && c.zone === zone && c.row === row && c.tier === tier && occupies(c, half))) empty += 1;
    }
  }
  return empty;
}

// Bỏ các phương án cố ý xếp lệch mạn: một bên thấp hơn hoặc để trống.
it.each([
  ...SCENARIOS.filter((s) => s.id !== 'list').map((s) => [s.id, () => buildScenario(s.id).containers] as const),
  ...LESSONS.filter((l) => l.id !== 'list').map((l) => ['bài ' + l.id, () => l.build().containers] as const),
])('%s: tầng nào có hàng thì kín mọi hàng ngang', (_name, build) => {
  const containers = build();
  const levels = new Set(containers.map((c) => [c.bay, c.zone, c.tier].join()));
  for (const level of levels) {
    const [bay, zone, tier] = level.split(',');
    expect([level, gaps(containers, Number(bay), zone as 'hold' | 'deck', Number(tier))]).toEqual([level, 0]);
  }
});

it.each([
  ...SCENARIOS.map((s) => [s.id, () => buildScenario(s.id).containers] as const),
  ...LESSONS.map((l) => ['bài ' + l.id, () => l.build().containers] as const),
])('%s: không chồng nào quá tải', (_name, build) => {
  expect(overloaded(build())).toEqual([]);
});

it('phương án chuẩn xếp kín năm tầng hầm ở mọi bay', () => {
  const { containers } = buildScenario('good');
  BAY_CENTERS.forEach((_, bay) => [0, 1, 2, 3, 4].forEach((tier) => expect(gaps(containers, bay, 'hold', tier)).toBe(0)));
});

it('hầm chỉ có hàng 01–08 và mọi ô hầm lọt qua miệng hầm 3D', () => {
  const { openings } = buildFeederHull();
  BAY_CENTERS.forEach((_, bay) => {
    for (const half of ['bow', 'stern'] as const) {
      const z = cargoZ({ bay, half, feet: 20 });
      const hatch = Math.min(...[-3, 0, 3].map((dz) => openings.find((o) => z >= o.z0 && z <= o.z1)!.halfAt(z + dz)));
      for (let tier = 0; tier < 5; tier += 1) {
        const [first, last] = rowsForTier(bay, 'hold', tier, half);
        if (first > last) continue;
        expect(first).toBeGreaterThanOrEqual(1);
        // Thành miệng hầm dày 0,5 m, tâm cách mép nắp 0,05 m.
        expect(rowCenterX(last) + CONT_40.w / 2).toBeLessThan(hatch - 0.2);
      }
    }
  });
});

it('các bài học đánh số liền nhau từ 1', () => {
  expect(LESSONS.map((l) => l.title.match(/^Bài (\d+) —/)?.[1])).toEqual(LESSONS.map((_, i) => String(i + 1)));
});

it('bài 11: chở nhiều nhất trong giới hạn tầm nhìn, đạt mọi mục kể cả sau khi dỡ từng cảng', () => {
  const setup = LESSONS.find((l) => l.id === 'practical-plan')!.build();
  let { containers } = setup;
  expect(containers).toHaveLength(containerCapacity(true));
  // Xếp lớp theo tuyến ở mọi bay: cảng tới trước nằm trên, cảng tới sau nằm dưới.
  for (const c of containers) {
    const port = c.zone === 'hold' ? (c.tier < 2 ? 'hongkong' : 'haiphong') : c.tier ? 'danang' : 'haiphong';
    expect(`${c.bay} ${c.zone} ${c.tier} ${c.port}`).toBe(`${c.bay} ${c.zone} ${c.tier} ${port}`);
  }
  expect(overstowed(containers)).toEqual([]);
  expect(heavyOverLight(containers)).toBe(0);
  for (const port of [null, 'danang', 'haiphong', 'hongkong']) {
    containers = containers.filter((c) => c.port !== port);
    expect(notes(evaluate({ ...setup, containers }), !port)).toEqual([]);
  }
});

it.each(['standard', 'fresh-water', 'voyage', 'practical-plan'])('bài %s: độ chúi không quá 1,5 m', (id) => {
  expect(Math.abs(lesson(id).ops.trimByStern)).toBeLessThanOrEqual(1.5);
});

it('diện tích ngâm nước khớp với cách cắt đa giác đầy đủ', () => {
  for (const polygon of stations.polygons) {
    for (let h = -1; h < 20; h += 0.37) {
      expect(areaBelow(polygon, h)).toBeCloseTo(polygonProperties(clipBelow(polygon, h)).area, 8);
    }
  }
});

describe('sức bền dọc', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s: cân bằng tải và khép kín ở mũi', (id) => {
    const { strength, ops } = results[id];
    expect(strength.totalWeight).toBeCloseTo(ops.displacement, 3);
    expect(Math.abs(strength.shear.at(-1)!)).toBeLessThan(0.01);
    expect(Math.abs(strength.moment.at(-1)!)).toBeLessThan(1);
  });
  it('giới hạn tham chiếu', () => {
    expect(limits.hog).toBeCloseTo(47979, -2);
    expect(limits.sag).toBeCloseTo(43293, -2);
  });
});

it('số tiêu chí đạt viết theo một chiều cho cả phương án đúng và sai', () => {
  const imo = (id: ScenarioId) => results[id].safety.checks.find((c) => c.id === 'imo')!.message;
  expect(imo('good')).toContain('Đạt 6/6');
  expect(imo('topheavy')).toContain('Đạt 0/6');
});
