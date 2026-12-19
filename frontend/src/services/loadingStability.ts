import { evaluateHydrostatics, type SectionTable } from './hydrostatics';
import { lcfAt } from './stabilityCurves';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LPP } from './containerShip';
import { cargoTotals, type CargoContainer } from './stowage';
import { totalCapacity } from './tanks';
import type { ImoCriterion, KnPoint, OpsResult, WeatherResult } from '../types/ship';

/**
 * Thuật toán xếp dỡ: cộng trọng lượng hàng (theo bay/hàng/tầng) với tàu không
 * hàng và nước dằn, suy mớn nước từ thể tích chiếm nước, tính KG hiệu chỉnh
 * mặt thoáng, GM, trim/chúi, heel và chu kỳ lắc; đối chiếu tiêu chuẩn IMO.
 */

export const LIGHTSHIP = { weight: 6200, kg: 8.2, lcgFromAP: 68 };
export const CONSUMABLES = { weight: 900, kg: 3.0, lcgFromAP: 18 };
export const BALLAST_CAPACITY_M3 = totalCapacity('Nước dằn');

function volumeAtDraft(table: SectionTable, draft: number): number {
  const result = evaluateHydrostatics(table, draft, 0);
  return result ? result.volume : 0;
}

function draftForVolume(table: SectionTable, targetVolume: number): number {
  let lo = table.keel;
  let hi = Math.min(table.deck - 0.05, table.keel + FEEDER_DEPTH);
  if (volumeAtDraft(table, hi) < targetVolume) return hi;
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (volumeAtDraft(table, mid) < targetVolume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function computeLoadingStability(
  table: SectionTable,
  containers: CargoContainer[],
  deckYAt: (z: number) => number,
  ballastFill: number,
  density: number,
): OpsResult | null {
  const fill = Math.min(Math.max(ballastFill, 0), 1);
  const ballastWeight = fill * BALLAST_CAPACITY_M3 * 1.025;
  const ballastKg = 2.3;
  const ballastLcg = 68;
  const fsc = 1.8 * fill * (1 - fill);

  const cargo = cargoTotals(containers, deckYAt);
  const displacement =
    LIGHTSHIP.weight + CONSUMABLES.weight + ballastWeight + cargo.weight;
  const volume = displacement / density;

  const draftMid = draftForVolume(table, volume);
  const hydro = evaluateHydrostatics(table, draftMid, 0);
  if (!hydro) return null;

  const momentVertical =
    LIGHTSHIP.weight * LIGHTSHIP.kg +
    CONSUMABLES.weight * CONSUMABLES.kg +
    ballastWeight * ballastKg +
    cargo.momentVertical;
  const kgRaw = momentVertical / displacement;
  const kgCorr = kgRaw + fsc;
  const kmt = hydro.kb + hydro.bmt;
  const gm = kmt - kgCorr;

  const momentLong =
    LIGHTSHIP.weight * LIGHTSHIP.lcgFromAP +
    CONSUMABLES.weight * CONSUMABLES.lcgFromAP +
    ballastWeight * ballastLcg +
    cargo.momentLongFromAP;
  const lcgFromAP = momentLong / displacement;
  const lcfFromAP = lcfAt(table, draftMid) + FEEDER_LPP / 2;

  const gmL = hydro.kb + hydro.bml - kgCorr;
  const tanTrim = gmL > 0.1 ? (lcgFromAP - lcfFromAP) / gmL : 0;
  const draftStern = draftMid - lcfFromAP * tanTrim;
  const draftBow = draftMid + (FEEDER_LPP - lcfFromAP) * tanTrim;

  const transverseCg = cargo.momentTransverse / displacement;
  const tanHeel = gm > 0.05 ? transverseCg / gm : transverseCg * 10;
  const heelDeg = (Math.atan(tanHeel) * 180) / Math.PI;

  const rollPeriod = (2 * Math.PI * 0.4 * FEEDER_BEAM) / Math.sqrt(9.81 * Math.max(gm, 0.01));

  return {
    displacement,
    volume,
    draftMid,
    draftStern,
    draftBow,
    trimByStern: draftStern - draftBow,
    tanTrim,
    heelDeg,
    tanHeel,
    kg: kgRaw,
    kgCorr,
    fsc,
    gm,
    kmt,
    lcgFromAP,
    lcfFromAP,
    cargoWeight: cargo.weight,
    cargoTeu: cargo.teu,
    ballastWeight,
    rollPeriod,
  };
}

function gzAt(points: KnPoint[], angle: number): number {
  if (angle <= 0) return 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (angle <= curr.angle) {
      const span = curr.angle - prev.angle;
      const t = span > 1e-9 ? (angle - prev.angle) / span : 0;
      return prev.gz + (curr.gz - prev.gz) * t;
    }
  }
  return points[points.length - 1]?.gz ?? 0;
}

function areaUnderGz(points: KnPoint[], fromDeg: number, toDeg: number): number {
  const steps = 40;
  let area = 0;
  let prevAngle = fromDeg;
  let prevGz = gzAt(points, fromDeg);
  for (let i = 1; i <= steps; i += 1) {
    const angle = fromDeg + ((toDeg - fromDeg) * i) / steps;
    const gz = gzAt(points, angle);
    area += ((prevGz + gz) / 2) * (((angle - prevAngle) * Math.PI) / 180);
    prevAngle = angle;
    prevGz = gz;
  }
  return area;
}

export function imoCriteria(knPoints: KnPoint[], gm: number): ImoCriterion[] {
  const area030 = areaUnderGz(knPoints, 0, 30);
  const area040 = areaUnderGz(knPoints, 0, 40);
  const area3040 = areaUnderGz(knPoints, 30, 40);
  const gz30 = gzAt(knPoints, 30);
  const maxPoint = knPoints.reduce(
    (best, point) => (point.gz > best.gz ? point : best),
    knPoints[0] ?? { angle: 0, kn: 0, gz: 0 },
  );

  return [
    {
      id: 'area030',
      label: 'Diện tích GZ 0–30°',
      value: area030,
      required: 0.055,
      unit: 'm·rad',
      pass: area030 >= 0.055,
    },
    {
      id: 'area040',
      label: 'Diện tích GZ 0–40°',
      value: area040,
      required: 0.09,
      unit: 'm·rad',
      pass: area040 >= 0.09,
    },
    {
      id: 'area3040',
      label: 'Diện tích GZ 30–40°',
      value: area3040,
      required: 0.03,
      unit: 'm·rad',
      pass: area3040 >= 0.03,
    },
    {
      id: 'gz30',
      label: 'GZ tại φ ≥ 30°',
      value: gz30,
      required: 0.2,
      unit: 'm',
      pass: gz30 >= 0.2,
    },
    {
      id: 'gzmax',
      label: `GZ lớn nhất (ở ${Math.round(maxPoint.angle)}°)`,
      value: maxPoint.gz,
      required: 0.2,
      unit: 'm',
      pass: maxPoint.gz >= 0.2 && maxPoint.angle >= 30,
    },
    {
      id: 'gm',
      label: 'GM ban đầu',
      value: gm,
      required: 0.15,
      unit: 'm',
      pass: gm >= 0.15,
    },
  ];
}

const K_FACTORS: Array<[number, number]> = [
  [2.5, 1.0],
  [3.0, 0.98],
  [3.5, 0.96],
  [4.0, 0.93],
  [4.5, 0.88],
  [5.0, 0.84],
  [5.5, 0.8],
  [6.0, 0.75],
  [6.5, 0.7],
];

function rollFactor(bOverT: number): number {
  if (bOverT <= K_FACTORS[0][0]) return K_FACTORS[0][1];
  for (let i = 1; i < K_FACTORS.length; i += 1) {
    const [x1, y1] = K_FACTORS[i - 1];
    const [x2, y2] = K_FACTORS[i];
    if (bOverT <= x2) {
      const t = (bOverT - x1) / (x2 - x1);
      return y1 + (y2 - y1) * t;
    }
  }
  return K_FACTORS[K_FACTORS.length - 1][1];
}

/** Tiêu chí thời tiết (IMO IS Code phần A, dạng năng lượng diện tích): b ≥ a. */
export function weatherCriterion(knPoints: KnPoint[], ops: OpsResult): WeatherResult {
  const draftMid = (ops.draftStern + ops.draftBow) / 2;
  const freeboard = Math.max(FEEDER_DEPTH - draftMid, 0.2);
  const phi1 = (Math.atan2(2 * freeboard, FEEDER_BEAM) * 180) / Math.PI;

  const projectedArea = FEEDER_LPP * freeboard * 0.9 + 2200;
  const centroidHeight = freeboard / 2 + 6;
  const lw1 = (504 * projectedArea * centroidHeight) / (1000 * 9.81 * Math.max(ops.displacement, 1));
  const lw2 = 1.5 * lw1;

  const k = rollFactor(FEEDER_BEAM / Math.max(draftMid, 0.5));
  const phi0 = Math.min(50, 109 * k * 0.3);

  const upperAngle = Math.min(phi1, 80);
  const effPhi0 = Math.min(phi0, upperAngle);
  const areaA = lw2 * ((effPhi0 * Math.PI) / 180);
  const areaB = areaUnderGz(knPoints, effPhi0, upperAngle);

  return { lw1, lw2, phi0: effPhi0, phi1, areaA, areaB, pass: areaB >= areaA };
}
