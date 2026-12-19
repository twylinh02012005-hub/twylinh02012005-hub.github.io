import { BufferAttribute, BufferGeometry, Color } from 'three';
import type { Bounds3 } from '../types/ship';

/**
 * Dựng vỏ tàu trơn bằng phương pháp lofting: mặt cắt ngang tại nhiều trạm
 * dọc thân được nội suy mượt (Catmull-Rom) rồi nối thành lưới bề mặt.
 * Kích thước chính (dài, rộng) lấy từ bao hình của mesh thân gốc,
 * các thông số còn lại theo hình dáng tàu hàng chuẩn.
 */

export interface HullParams {
  loa: number;
  beam: number;
  depthDeck: number;
  designDraft: number;
  keelY: number;
  centerX: number;
  centerZ: number;
}

export interface SmoothHull {
  geometry: BufferGeometry;
  params: HullParams;
  /** Cao độ boong chính (mâm) tại vị trí dọc thân z. */
  deckYAt: (z: number) => number;
  bounds: Bounds3;
}

/** Mớn nước tối đa trên thanh trượt (theo boong giữa tàu của SV Feeder 1200). */
export const HULL_DRAFT_MAX = 13.5;
export const HULL_KG_MAX = 13.5;

/** Độ phân giải lưới vỏ: trạm dọc thân và số điểm mỗi nửa mặt cắt. */
export const HULL_STATIONS = 129;
export const HULL_SECTION_POINTS = 33;

type Ctrl = Array<[number, number]>;

function catmullRom(points: Ctrl, x: number): number {
  const n = points.length;
  if (x <= points[0][0]) return points[0][1];
  if (x >= points[n - 1][0]) return points[n - 1][1];

  let i = 0;
  while (i < n - 2 && x > points[i + 1][0]) i += 1;

  const p1 = points[i];
  const p2 = points[i + 1];
  const p0 = i > 0 ? points[i - 1] : p1;
  const p3 = i + 2 < n ? points[i + 2] : p2;

  const t = (x - p1[0]) / Math.max(p2[0] - p1[0], 1e-9);
  const t2 = t * t;
  const t3 = t2 * t;

  return (
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
  );
}

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Hệ số nửa rộng theo chiều dài: 0 = đuôi (transom), 1 = mũi. */
const HALF_BREADTH_PROFILE: Ctrl = [
  [0, 0.74],
  [0.04, 0.9],
  [0.12, 0.985],
  [0.2, 1],
  [0.62, 1],
  [0.78, 0.97],
  [0.86, 0.88],
  [0.92, 0.72],
  [0.97, 0.45],
  [1, 0.02],
];

/** Hình dạng nửa mặt cắt: v = 0 tại keel, 1 tại boong. */
const SECTION_PROFILE: Ctrl = [
  [0, 0],
  [0.06, 0.62],
  [0.14, 0.88],
  [0.28, 0.97],
  [0.45, 0.995],
  [0.65, 1],
  [0.85, 1.004],
  [1, 1],
];

export function buildSmoothHull(input: {
  loa: number;
  beam: number;
  keelY: number;
  centerX: number;
  centerZ: number;
  depthDeck?: number;
  designDraft?: number;
  sheerStern?: number;
  sheerBow?: number;
  keelRiseStern?: number;
  keelRiseBow?: number;
  stemRake?: number;
  flareBow?: number;
  deckOpenings?: Array<{ z0: number; z1: number }>;
}): SmoothHull {
  const sheerStern = input.sheerStern ?? 0.55;
  const sheerBow = input.sheerBow ?? 1.25;
  const keelRiseStern = input.keelRiseStern ?? 1.5;
  const keelRiseBow = input.keelRiseBow ?? 3.1;
  const stemRake = input.stemRake ?? 0;
  const flareBow = input.flareBow ?? 0;
  const deckOpenings = input.deckOpenings ?? [];
  const params: HullParams = {
    loa: Math.max(input.loa, 1),
    beam: Math.max(input.beam, 1),
    depthDeck: input.depthDeck ?? 6.0,
    designDraft: input.designDraft ?? 4.6,
    keelY: input.keelY,
    centerX: input.centerX,
    centerZ: input.centerZ,
  };

  const { loa, beam, depthDeck, designDraft, keelY } = params;
  const halfBeam = beam / 2;

  const stationZ = (s: number): number => -loa / 2 + s * loa;
  const deckYAtS = (s: number): number =>
    keelY + depthDeck + sheerStern * smoothstep(0.28, 0, s) + sheerBow * smoothstep(0.72, 1, s);
  const keelYAtS = (s: number): number => {
    const sternRise = keelRiseStern * smoothstep(0.1, 0, s);
    const bowRise = keelRiseBow * smoothstep(0.8, 1, s);
    return keelY + sternRise + bowRise;
  };
  const deckYAt = (z: number): number => deckYAtS((z + loa / 2) / loa);

  const STATIONS = HULL_STATIONS;
  const SECTION_POINTS = HULL_SECTION_POINTS; // mỗi nửa mặt cắt, gồm keel và boong

  // Vòng mặt cắt đầy đủ cho mỗi trạm: boong mạn trái → keel → boong mạn phải.
  const loopSize = SECTION_POINTS * 2 - 1;
  const positions: number[] = [];
  const colors: number[] = [];
  const parts: number[] = [];

  const antifouling = new Color('#a34a30');
  const boottop = new Color('#11181d');
  const topside = new Color('#2d4453');
  const deckColor = new Color('#54626b');

  const sideColor = (y: number): Color => {
    if (y < keelY + designDraft - 0.3) return antifouling;
    if (y < keelY + designDraft + 0.35) return boottop;
    return topside;
  };

  for (let i = 0; i < STATIONS; i += 1) {
    const s = i / (STATIONS - 1);
    const z = stationZ(s);
    const half = halfBeam * Math.max(catmullRom(HALF_BREADTH_PROFILE, s), 0.015);
    const yKeel = keelYAtS(s);
    const yDeck = deckYAtS(s);
    const bowFactor = smoothstep(0.82, 1, s);
    const sternFactor = smoothstep(0.14, 0, s);

    const section: Array<[number, number, number]> = []; // [x, y, z]
    const sectionShape = (v: number): number => {
      let g = catmullRom(SECTION_PROFILE, v);
      const vShape = Math.pow(v, 1.35);
      const blend = Math.min(bowFactor * 0.85 + sternFactor * 0.35, 0.9);
      g = g * (1 - blend) + vShape * blend;
      return g * (1 + flareBow * bowFactor * smoothstep(0.55, 1, v));
    };
    const rakeZ = (v: number): number => z + stemRake * bowFactor * Math.pow(v, 1.6);
    for (let j = SECTION_POINTS - 1; j >= 0; j -= 1) {
      const v = j / (SECTION_POINTS - 1);
      section.push([-half * sectionShape(v), yKeel + v * (yDeck - yKeel), rakeZ(v)]);
    }
    for (let j = 1; j < SECTION_POINTS; j += 1) {
      const v = j / (SECTION_POINTS - 1);
      section.push([half * sectionShape(v), yKeel + v * (yDeck - yKeel), rakeZ(v)]);
    }

    for (const [x, y, pz] of section) {
      positions.push(x, y, pz);
      const c = sideColor(y);
      colors.push(c.r, c.g, c.b);
      parts.push(1);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < STATIONS - 1; i += 1) {
    for (let j = 0; j < loopSize - 1; j += 1) {
      const a = i * loopSize + j;
      const b = a + loopSize;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  // Mặt boong: dải ngang giữa hai mạn, hơi cong (camber).
  const DECK_ACROSS = 17;
  const deckStart = positions.length / 3;
  for (let i = 0; i < STATIONS; i += 1) {
    const s = i / (STATIONS - 1);
    const bowFactorDeck = smoothstep(0.82, 1, s);
    const z = stationZ(s) + stemRake * bowFactorDeck;
    const halfBase = halfBeam * Math.max(catmullRom(HALF_BREADTH_PROFILE, s), 0.015);
    const half = halfBase * (1 + flareBow * bowFactorDeck);
    const yDeck = deckYAtS(s);
    for (let k = 0; k < DECK_ACROSS; k += 1) {
      const f = k / (DECK_ACROSS - 1);
      const x = -half + 2 * half * f;
      const camber = 0.016 * beam * (1 - Math.pow(2 * f - 1, 2));
      positions.push(x, yDeck + camber, z);
      colors.push(deckColor.r, deckColor.g, deckColor.b);
      parts.push(2);
    }
  }
  for (let i = 0; i < STATIONS - 1; i += 1) {
    const sMid = (i + 0.5) / (STATIONS - 1);
    const zMid = stationZ(sMid) + stemRake * smoothstep(0.82, 1, sMid);
    if (deckOpenings.some((opening) => zMid > opening.z0 && zMid < opening.z1)) continue;
    for (let k = 0; k < DECK_ACROSS - 1; k += 1) {
      const a = deckStart + i * DECK_ACROSS + k;
      const b = a + DECK_ACROSS;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  // Đuôi phẳng (transom): quạt tam giác từ tâm vòng mặt cắt đầu tiên.
  const sternSectionStart = 0;
  const sternCenterIndex = positions.length / 3;
  const sternY = keelYAtS(0) + (deckYAtS(0) - keelYAtS(0)) * 0.45;
  positions.push(0, sternY, stationZ(0));
  const sc = sideColor(sternY);
  colors.push(sc.r, sc.g, sc.b);
  parts.push(1);
  for (let j = 0; j < loopSize - 1; j += 1) {
    indices.push(sternCenterIndex, sternSectionStart + j + 1, sternSectionStart + j);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('part', new BufferAttribute(new Uint8Array(parts), 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const bounds: Bounds3 = {
    min: { x: -halfBeam, y: keelY, z: -loa / 2 },
    max: { x: halfBeam * (1 + flareBow), y: deckYAtS(1), z: loa / 2 + stemRake },
  };

  return { geometry, params, deckYAt, bounds };
}
