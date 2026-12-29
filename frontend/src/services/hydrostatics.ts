import type { HydrostaticsResult } from '../types/ship';

export type Point2 = [number, number];

export interface Section {
  y: number;
  area: number;
  cu: number;
  cv: number;
  iu: number;
  iv: number;
}

export interface SectionTable {
  sections: Section[];
  band: number;
  keel: number;
  deck: number;
  lengthAxis: 'x' | 'z';
  centerV: number;
}

export interface TableOptions {
  slices: number;
}

/** Bao lồi 2D bằng thuật toán monotone chain, O(n log n). */
export function convexHull(points: Point2[]): Point2[] {
  if (points.length < 3) return points.slice();
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const cross = (o: Point2, a: Point2, b: Point2): number =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Point2[] = [];
  for (const point of sorted) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0
    ) {
      lower.pop();
    }
    lower.push(point);
  }

  const upper: Point2[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const point = sorted[i];
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0
    ) {
      upper.pop();
    }
    upper.push(point);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

interface PolygonProperties {
  area: number;
  cu: number;
  cv: number;
  iu: number;
  iv: number;
}

/**
 * Diện tích, trọng tâm và mô men quán tính cấp 2 của đa giác.
 * iu/iv là mô men quanh trục song song đi qua trọng tâm.
 */
export function polygonProperties(polygon: Point2[]): PolygonProperties {
  const n = polygon.length;
  if (n < 3) return { area: 0, cu: 0, cv: 0, iu: 0, iv: 0 };

  let twiceArea = 0;
  let sumU = 0;
  let sumV = 0;
  let sumIu = 0;
  let sumIv = 0;

  for (let i = 0; i < n; i += 1) {
    const [u0, v0] = polygon[i];
    const [u1, v1] = polygon[(i + 1) % n];
    const cross = u0 * v1 - u1 * v0;
    twiceArea += cross;
    sumU += (u0 + u1) * cross;
    sumV += (v0 + v1) * cross;
    sumIu += (v0 * v0 + v0 * v1 + v1 * v1) * cross;
    sumIv += (u0 * u0 + u0 * u1 + u1 * u1) * cross;
  }

  const signedArea = twiceArea / 2;
  const area = Math.abs(signedArea);
  if (area < 1e-9) return { area: 0, cu: 0, cv: 0, iu: 0, iv: 0 };

  const orientation = signedArea >= 0 ? 1 : -1;
  const cu = sumU / (6 * signedArea);
  const cv = sumV / (6 * signedArea);
  const iuOrigin = (orientation * sumIu) / 12;
  const ivOrigin = (orientation * sumIv) / 12;

  return {
    area,
    cu,
    cv,
    iu: Math.max(iuOrigin - area * cv * cv, 0),
    iv: Math.max(ivOrigin - area * cu * cu, 0),
  };
}

/**
 * Dựng bảng tiết diện ngang theo từng lát cắt thuỷ tĩnh.
 * Bảng được tính một lần cho mỗi đám mây điểm, sau đó mọi thay đổi
 * mớn nước chỉ cần tích phân lại O(số lát cắt).
 */
export function buildSectionTable(positions: Float32Array, options: TableOptions): SectionTable {
  const slices = Math.max(options.slices, 8);

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  // Không có điểm nào, hoặc mọi điểm nằm trên một mặt phẳng ngang: không cắt lát được.
  if (!(maxY > minY)) {
    return {
      sections: [],
      band: 0,
      keel: 0,
      deck: 0,
      lengthAxis: 'x',
      centerV: 0,
    };
  }

  const lengthAxis: 'x' | 'z' = maxX - minX >= maxZ - minZ ? 'x' : 'z';
  const centerV = lengthAxis === 'x' ? (minZ + maxZ) / 2 : (minX + maxX) / 2;
  const band = (maxY - minY) / slices;

  const buckets: Point2[][] = Array.from({ length: slices }, () => []);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const index = Math.min(Math.floor((y - minY) / band), slices - 1);
    const u = lengthAxis === 'x' ? x : z;
    const v = lengthAxis === 'x' ? z : x;
    buckets[index].push([u, v]);
  }

  const sections: Section[] = [];
  for (let i = 0; i < slices; i += 1) {
    const y = minY + (i + 0.5) * band;
    const polygon = convexHull(buckets[i]);
    const props = polygonProperties(polygon);
    sections.push({ y, ...props });
  }

  return {
    sections,
    band,
    keel: minY,
    deck: maxY,
    lengthAxis,
    centerV,
  };
}

const waterDensity = 1.025;

export function evaluateHydrostatics(
  table: SectionTable,
  draft: number,
  kg: number,
  density = waterDensity,
): HydrostaticsResult | null {
  const { sections, band, keel } = table;
  if (sections.length === 0 || draft <= keel || band <= 0) return null;

  let volume = 0;
  let momentY = 0;
  let momentU = 0;

  for (const section of sections) {
    const y0 = section.y - band / 2;
    if (y0 >= draft) break;
    const h = Math.min(draft - y0, band);
    if (h <= 0) continue;
    const dv = section.area * h;
    volume += dv;
    momentY += dv * (y0 + h / 2);
    momentU += dv * section.cu;
  }

  if (volume <= 1e-6) return null;

  const kb = momentY / volume;
  // Gốc dọc là giữa Lpp (z = 0), không phải giữa bao hình vỏ: mũi nhô thêm 3,4 m nên hai điểm này lệch nhau 1,7 m.
  const lcb = momentU / volume;

  // Nội suy mặt đường nước tại đúng mớn nước.
  let lower = sections[0];
  let upper = sections[sections.length - 1];
  for (let i = 0; i < sections.length - 1; i += 1) {
    if (sections[i].y <= draft && sections[i + 1].y >= draft) {
      lower = sections[i];
      upper = sections[i + 1];
      break;
    }
  }
  const span = upper.y - lower.y;
  const t = span > 1e-9 ? Math.min(Math.max((draft - lower.y) / span, 0), 1) : 0;
  const waterplaneArea = lower.area + (upper.area - lower.area) * t;
  const iu = lower.iu + (upper.iu - lower.iu) * t;
  const iv = lower.iv + (upper.iv - lower.iv) * t;

  const bmt = waterplaneArea > 0 ? iu / volume : 0;
  const bml = waterplaneArea > 0 ? iv / volume : 0;
  const gm = kb + bmt - kg;

  return {
    draft,
    volume,
    displacement: volume * density,
    waterplaneArea,
    tpc: (waterplaneArea * density) / 100,
    lcb,
    kb,
    bmt,
    bml,
    gm,
  };
}
