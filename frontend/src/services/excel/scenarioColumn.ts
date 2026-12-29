import { feederDeckY } from '../deckHeight';
import { dossierOf, type HullModel } from '../loadingDossier';
import { computeLoadingStability, summarizeMass } from '../loadingStability';
import { computeKnCurve } from '../stabilityCurves';
import { BAY_CENTERS, type BayHalf, type CargoContainer } from '../stowage';
import { TANKS } from '../tanks';
import { buildScenario, SCENARIOS } from '../scenarios';
import type { Scalar } from './calc';
import type { ImoCriterion, ImoGzCriterion, KnPoint, OpsResult, StrengthResult, WeatherResult } from '../../types/ship';

/** Một trạng thái tải và mọi kết quả của phần mềm cho trạng thái đó. */
export interface SolvedLoading {
  containers: CargoContainer[];
  ops: OpsResult;
  criteria: ImoCriterion[];
  gzCriteria: ImoGzCriterion[];
  cargoKn: KnPoint[];
  weather: WeatherResult;
  strength: StrengthResult | null;
  blind: number | null;
}

/** 25 két có trong khuôn. Két nhóm "Khác" không tham gia tính ổn định. */
export const LOAD_TANKS = TANKS.filter((tank) => tank.group !== 'Khác');

/** 24 nhóm hàng của khuôn: từng bay từ lái về mũi, mỗi bay gồm hàng 40 ft, 20 ft nửa mũi, 20 ft nửa lái. */
export const CARGO_GROUPS = BAY_CENTERS.flatMap((_, bay) => ([undefined, 'bow', 'stern'] as (BayHalf | undefined)[]).map((half) => ({ bay, half })));
const inGroup = (containers: CargoContainer[], { bay, half }: typeof CARGO_GROUPS[number]) =>
  containers.filter((c) => c.bay === bay && (c.feet === 20 ? c.half : undefined) === half);

const found = (x: number | null, none = 'không có'): Scalar => (x === null || Number.isNaN(x) ? none : Number.isFinite(x) ? x : 'vô cùng');

/** Một cột của trang "Phương án", từ dòng 4 trở xuống. */
export function scenarioColumn(name: string, { containers, ops, criteria, gzCriteria, cargoKn, weather, strength, blind }: SolvedLoading): Scalar[] {
  const groups = CARGO_GROUPS.map((group) => {
    const cargo = inGroup(containers, group);
    return { ...summarizeMass(cargo, feederDeckY), tiers: Math.max(0, ...cargo.filter((c) => c.zone === 'deck').map((c) => c.tier + 1)) };
  });
  const passed = (pass: boolean) => (pass ? 1 : 0);
  return [
    name, ops.density,
    ...LOAD_TANKS.map(({ id }) => ops.tanks.find((t) => t.id === id)?.fill ?? 0),
    ...groups.map((g) => g.weight), ...groups.map((g) => g.vcg), ...groups.map((g) => g.tcg), ...groups.map((g) => g.tiers),
    ops.displacement, ops.kg, ops.lcgFromAP, ops.tcg, ops.fsc, ops.kgCorr, ops.draftMid, ops.kmt, ops.gm, ops.lcbFromAP, ops.lcfFromAP, ops.tpc, ops.mctc,
    ops.trimByStern, ops.draftStern, ops.draftBow, ops.heelDeg, ops.rollPeriod, ops.deckEdgeAngle,
    ...criteria.slice(0, 4).map((c) => c.value), gzCriteria[0].value, criteria[4].value, gzCriteria[1].value,
    passed(criteria.every((c) => c.pass)),
    ops.windArea, weather.lw1, weather.lw2, found(weather.phi0), weather.phi1, found(weather.phiC1), weather.phi2,
    found(weather.areaA), found(weather.areaB), passed(weather.pass),
    found(strength?.maxShear.value ?? null), found(strength?.maxMoment.value ?? null), found(strength?.governing?.usage ?? null), found(blind),
    ...cargoKn.map(({ angle, kn }) => kn - ops.kgCorr * Math.sin((angle * Math.PI) / 180) - Math.abs(ops.tcg) * Math.cos((angle * Math.PI) / 180)),
    ...(strength ? [...strength.shear, ...strength.moment] : Array<Scalar>(98).fill('không có')),
  ];
}

/** Tính một phương án có sẵn, theo đúng chuỗi của bộ tính trong ứng dụng. */
function solve(hull: HullModel, id: (typeof SCENARIOS)[number]['id']): SolvedLoading {
  const { containers, ballastFill, density, ...rest } = buildScenario(id);
  const tanks = 'tankFills' in rest && rest.tankFills ? rest.tankFills : ballastFill;
  const ops = computeLoadingStability(hull.table, containers, feederDeckY, tanks, density)!;
  const cargoKn = computeKnCurve(hull.stations, ops.volume, ops.kgCorr);
  const dossier = dossierOf(hull, { containers, tanks, density, lastOp: null, ops, cargoKn }, feederDeckY);
  return { ...dossier, containers, ops, cargoKn, weather: dossier.weather! };
}

/** 13 cột phương án có sẵn. */
export const presetColumns = (hull: HullModel): Scalar[][] => SCENARIOS.map(({ id, title }) => scenarioColumn(title, solve(hull, id)));
