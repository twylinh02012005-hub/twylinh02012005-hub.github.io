import { BufferAttribute, BufferGeometry, Color } from 'three';
import type { Bounds3 } from '../types/ship';
import { HULL_PAINT } from './shipConstants';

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
  /** Giới hạn mặt cắt tại vị trí dọc và cao độ, dùng để giữ chi tiết trong vỏ. */
  sectionAt: (z: number, y: number) => { keel: number; halfBreadth: number };
  /** Nửa chiều rộng mép boong theo tọa độ dọc thực tế. */
  deckHalfBreadthAt: (z: number) => number;
  openings: Array<{ z0: number; z1: number; halfAt: (z: number) => number }>;
  bounds: Bounds3;
}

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

/** Như trên cho mũi thẳng đứng: phần mũi lượn tròn đều tới sống mũi. */
const VERTICAL_BOW_BREADTH: Ctrl = [
  ...HALF_BREADTH_PROFILE.filter(([s]) => s < 0.8),
  [0.86, 0.9],
  [0.91, 0.78],
  [0.95, 0.61],
  [0.98, 0.39],
  [0.993, 0.21],
  [1, 0.03],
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
  /** Phần chiều cao mặt cắt (0 = ki, 1 = boong) bắt đầu loe mũi. */
  flareFrom?: number;
  /** Mũi thẳng đứng: ki phẳng tới sát mũi rồi lượn lên trong đoạn dài `length`, cao `height` (m). Thay cho keelRiseBow. */
  forefoot?: { length: number; height: number };
  deckOpenings?: Array<{ z0: number; z1: number; halfWidth?: number | 'fit'; insetAt?: (z: number) => number }>;
}): SmoothHull {
  const sheerStern = input.sheerStern ?? 0.55;
  const sheerBow = input.sheerBow ?? 1.25;
  const keelRiseStern = input.keelRiseStern ?? 1.5;
  const keelRiseBow = input.keelRiseBow ?? 3.1;
  const stemRake = input.stemRake ?? 0;
  const flareBow = input.flareBow ?? 0;
  const flareFrom = input.flareFrom ?? 0.55;
  // Mũi thẳng có mép boong tròn đầy hơn, giống tàu container thật khi nhìn từ trên.
  const halfBreadth = input.forefoot ? VERTICAL_BOW_BREADTH : HALF_BREADTH_PROFILE;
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
    keelY + depthDeck + sheerStern * smoothstep(0.28, 0, s) + sheerBow * smoothstep(0.92, 1, s);
  const keelYAtS = (s: number): number => {
    const sternRise = keelRiseStern * smoothstep(0.083, 0.01, s);
    const foot = input.forefoot;
    const t = foot ? Math.max(0, 1 - ((1 - s) * loa) / foot.length) : 0;
    const bowRise = foot ? foot.height * (1 - Math.sqrt(1 - t * t)) : keelRiseBow * smoothstep(0.8, 1, s);
    return keelY + sternRise + bowRise;
  };
  const deckYAt = (z: number): number => deckYAtS((z + loa / 2) / loa);

  const deckAt = (z: number) => {
    const deckZ = (i: number): number => {
      const s = i / (HULL_STATIONS - 1);
      return stationZ(s) + stemRake * smoothstep(0.82, 1, s);
    };
    if (z < deckZ(0) || z > deckZ(HULL_STATIONS - 1)) return { half: 0, y: deckYAt(z) };
    let lo = 0;
    let hi = HULL_STATIONS - 1;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (deckZ(mid) < z) lo = mid;
      else hi = mid;
    }
    const widthAt = (i: number): number => {
      const s = i / (HULL_STATIONS - 1);
      return halfBeam * Math.max(catmullRom(halfBreadth, s), 0.015)
        * (1 + flareBow * smoothstep(0.82, 1, s));
    };
    const t = (z - deckZ(lo)) / (deckZ(hi) - deckZ(lo));
    return {
      half: widthAt(lo) * (1 - t) + widthAt(hi) * t,
      y: deckYAtS(lo / (HULL_STATIONS - 1)) * (1 - t) + deckYAtS(hi / (HULL_STATIONS - 1)) * t,
    };
  };
  const deckHalfBreadthAt = (z: number): number => deckAt(z).half;
  const openings = deckOpenings.map((opening) => {
    if (opening.halfWidth !== 'fit') return { ...opening, halfAt: (z: number) => Number(opening.halfWidth ?? Infinity) - (opening.insetAt?.(z) ?? 0) };
    let halfWidth = 11.9;
    for (let z = opening.z0 - 0.25; z <= opening.z1 + 0.25; z += 0.25) {
      halfWidth = Math.min(halfWidth, deckHalfBreadthAt(z) - 0.6);
    }
    return { ...opening, halfAt: (z: number) => Math.max(0.3, halfWidth - (opening.insetAt?.(z) ?? 0)) };
  });

  const sectionAt = (z: number, y: number): { keel: number; halfBreadth: number } => {
    // Giao mặt phẳng (y, z) với các tam giác mạn phải thực tế của lưới vỏ.
    const station = Math.max(0, Math.min(STATIONS - 1, (z + loa / 2) / loa * (STATIONS - 1)));
    const keelIndex = Math.min(Math.floor(station), STATIONS - 2);
    const keelT = station - keelIndex;
    const keel = keelYAtS(keelIndex / (STATIONS - 1)) * (1 - keelT)
      + keelYAtS((keelIndex + 1) / (STATIONS - 1)) * keelT;
    if (y <= keel) return { keel, halfBreadth: 0 };

    // Gọi hàng chục nghìn lần lúc mở trang nên đọc thẳng `positions`, không tạo mảng tạm cho từng đỉnh.
    const at = (i: number, j: number): number => (i * loopSize + SECTION_POINTS - 1 + j) * 3;
    const intersect = (a: number, b: number, c: number): number | null => {
      const cy = positions[c + 1];
      const cz = positions[c + 2];
      const bcy = positions[b + 1] - cy;
      const cbz = cz - positions[b + 2];
      const acy = positions[a + 1] - cy;
      const acz = positions[a + 2] - cz;
      const det = bcy * acz + cbz * acy;
      if (Math.abs(det) < 1e-10) return null;
      const u = (bcy * (z - cz) + cbz * (y - cy)) / det;
      const v = ((cy - positions[a + 1]) * (z - cz) + acz * (y - cy)) / det;
      const w = 1 - u - v;
      return u >= -1e-7 && v >= -1e-7 && w >= -1e-7 ? u * positions[a] + v * positions[b] + w * positions[c] : null;
    };
    const span = Math.ceil(Math.abs(stemRake) / (loa / (STATIONS - 1))) + 2;
    const first = Math.max(0, Math.floor(station) - span);
    const last = Math.min(STATIONS - 2, Math.floor(station) + span);
    for (let i = first; i <= last; i += 1) {
      // Các điểm gần đáy không cách đều theo chiều cao; tìm trên lưới thật.
      let lower = 0;
      let upper = SECTION_POINTS - 1;
      while (upper - lower > 1) {
        const mid = Math.floor((lower + upper) / 2);
        if (positions[at(i, mid) + 1] < y) lower = mid;
        else upper = mid;
      }
      const j0 = Math.max(0, lower - 5);
      const j1 = Math.min(SECTION_POINTS - 2, lower + 5);
      for (let j = j0; j <= j1; j += 1) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i, j + 1);
        const d = at(i + 1, j + 1);
        const x = intersect(a, c, b) ?? intersect(b, c, d);
        if (x !== null) return { keel, halfBreadth: Math.max(0, x) };
      }
    }
    return { keel, halfBreadth: 0 };
  };

  const STATIONS = HULL_STATIONS;
  const SECTION_POINTS = HULL_SECTION_POINTS; // mỗi nửa mặt cắt, gồm keel và boong

  // Vòng mặt cắt đầy đủ cho mỗi trạm: boong mạn trái → keel → boong mạn phải.
  const loopSize = SECTION_POINTS * 2 - 1;
  const positions: number[] = [];
  const colors: number[] = [];
  const parts: number[] = [];

  const antifouling = new Color(HULL_PAINT.bottom);
  const boottop = new Color(HULL_PAINT.boottop);
  const topside = new Color(HULL_PAINT.topside);
  const deckColor = new Color('#54626b');

  const sideColor = (y: number): Color => {
    if (y < keelY + designDraft - 0.3) return antifouling;
    if (y < keelY + designDraft + 0.35) return boottop;
    return topside;
  };

  for (let i = 0; i < STATIONS; i += 1) {
    const s = i / (STATIONS - 1);
    const z = stationZ(s);
    const half = halfBeam * Math.max(catmullRom(halfBreadth, s), 0.015);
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
      return g * (1 + flareBow * bowFactor * smoothstep(flareFrom, 1, v));
    };
    const rakeZ = (v: number): number => z + stemRake * bowFactor * Math.pow(v, 1.6);
    // Đáy phẳng rộng ở giữa tàu, lượn dần lên vùng hông; không thêm mesh
    // chồng lấn để mặt vỏ và phần tính toán cùng dùng một hình học.
    const bottomHeight = (v: number): number => {
      const transition = 0.2;
      return v < transition ? v * v * (2 * transition - v) / (transition * transition) : v;
    };
    for (let j = SECTION_POINTS - 1; j >= 0; j -= 1) {
      const v = j / (SECTION_POINTS - 1);
      section.push([-half * sectionShape(v), yKeel + bottomHeight(v) * (yDeck - yKeel), rakeZ(v)]);
    }
    for (let j = 1; j < SECTION_POINTS; j += 1) {
      const v = j / (SECTION_POINTS - 1);
      section.push([half * sectionShape(v), yKeel + bottomHeight(v) * (yDeck - yKeel), rakeZ(v)]);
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
  const sideSteps = 32;
  const DECK_ACROSS = sideSteps * 2 + 1;
  // Thêm các mép hầm vào lưới boong để tránh khe hở giữa các trạm.
  const cuts = new Set<number>();
  for (let i = 0; i < STATIONS; i++) {
    const t = i / (STATIONS - 1);
    cuts.add(stationZ(t) + stemRake * smoothstep(0.82, 1, t));
  }
  for (const { z0, z1 } of openings) cuts.add(z0).add((z0 + z1) / 2).add(z1);
  const deckStart = positions.length / 3;
  const rows = [...cuts].sort((a, b) => a - b);
  for (const [i, z] of rows.entries()) {
    const { half, y } = deckAt(z);
    const edge = openings.find(o => z >= o.z0 && z <= o.z1);
    const inner = Math.min(half, edge?.halfAt(z) ?? 0);
    const mid = (rows[i - 1] + z) / 2;
    const open = openings.some(o => mid > o.z0 && mid < o.z1);
    for (let k = 0; k < DECK_ACROSS; k++) {
      const f = k / (DECK_ACROSS - 1) * 2 - 1;
      const fraction = edge ? Math.max(0, (Math.abs(f) * sideSteps - 1) / (sideSteps - 1)) : Math.abs(f);
      const x = Math.sign(f) * (inner + (half - inner) * fraction);
      const camber = 0.016 * beam * (1 - (x / Math.max(half, 0.001)) ** 2);
      const idx = positions.length / 3;
      positions.push(x, y + camber, z);
      colors.push(deckColor.r, deckColor.g, deckColor.b);
      parts.push(2);
      if (!i || !k || (open && Math.abs(k - DECK_ACROSS / 2) < 1)) continue;
      const prev = idx - DECK_ACROSS;
      indices.push(prev - 1, idx - 1, prev, idx - 1, idx, prev);
    }
  }

  // Mặt đuôi có pháp tuyến riêng, đi theo cả mép cong của boong.
  const sternCenterIndex = positions.length / 3;
  const sternY = (keelYAtS(0) + deckYAtS(0)) / 2;
  const addTransomVertex = (x: number, y: number) => {
    const c = sideColor(y);
    positions.push(x, y, stationZ(0));
    colors.push(c.r, c.g, c.b);
    parts.push(1);
  };
  addTransomVertex(0, sternY);
  for (let j = 0; j < loopSize; j++) {
    addTransomVertex(positions[3 * j], positions[3 * j + 1]);
  }
  for (let k = DECK_ACROSS - 2; k > 0; k--) {
    const offset = 3 * (deckStart + k);
    addTransomVertex(positions[offset], positions[offset + 1]);
  }
  const rimCount = loopSize + DECK_ACROSS - 2;
  for (let j = 0; j < rimCount; j++) {
    const first = sternCenterIndex + 1;
    indices.push(sternCenterIndex, first + (j + 1) % rimCount, first + j);
  }

  // Khép kín mặt cắt cuối ở mũi, tránh lộ khe khi nhìn từ dưới đáy.
  const bowStart = (STATIONS - 1) * loopSize;
  const bowCenterIndex = positions.length / 3;
  const bowMid = bowStart + Math.floor((SECTION_POINTS - 1) / 2);
  const bowY = positions[bowMid * 3 + 1];
  positions.push(0, bowY, positions[bowMid * 3 + 2]);
  const bc = sideColor(bowY);
  colors.push(bc.r, bc.g, bc.b);
  parts.push(1);
  for (let j = 0; j < loopSize - 1; j += 1) {
    indices.push(bowCenterIndex, bowStart + j, bowStart + j + 1);
  }
  // Phần cuối nối hai mép boong theo đúng mép cong của boong. `part` = 0: chỉ để vẽ, không lấy điểm tính thủy tĩnh.
  const lastRow = deckStart + (rows.length - 1) * DECK_ACROSS;
  const rim = [bowStart + loopSize - 1, ...Array.from({ length: DECK_ACROSS - 2 }, (_, k) => lastRow + DECK_ACROSS - 2 - k), bowStart];
  const capStart = positions.length / 3;
  for (const source of [bowCenterIndex, ...rim]) {
    const y = positions[source * 3 + 1];
    const c = sideColor(y);
    positions.push(positions[source * 3], y, positions[source * 3 + 2]);
    colors.push(c.r, c.g, c.b);
    parts.push(0);
  }
  for (let k = 1; k < rim.length; k += 1) indices.push(capStart, capStart + k, capStart + k + 1);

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

  return { geometry, params, deckYAt, sectionAt, deckHalfBreadthAt, openings, bounds };
}
