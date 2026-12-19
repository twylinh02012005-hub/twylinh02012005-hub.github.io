import { BufferGeometry, Vector3 } from 'three';
import { mulberry32 } from '../utils/math';
import type { Bounds3, PointCloudData } from '../types/ship';

export interface SampleSurfaceOptions {
  seed?: number;
  /** Trả về true để giữ tam giác. part: 1 = thân tàu. */
  triangleFilter?: (centroidY: number, normalY: number, part: number) => boolean;
}

/**
 * Lấy mẫu bề mặt theo diện tích tam giác (area-weighted sampling).
 * Mỗi tam giác nhận xác suất tỉ lệ với diện tích, sau đó lấy điểm
 * theo toạ độ trọng tâm ngẫu nhiên đều (uniform barycentric).
 */
export function sampleSurfacePoints(
  geometry: BufferGeometry,
  count: number,
  options: SampleSurfaceOptions = {},
): Float32Array {
  const position = geometry.getAttribute('position');
  if (!position) return new Float32Array(0);

  const partAttribute = geometry.getAttribute('part');
  const indexAttribute = geometry.getIndex();
  const random = mulberry32(options.seed ?? 1);

  const readVertex = (vertexIndex: number, out: Vector3): Vector3 =>
    out.fromBufferAttribute(position, vertexIndex);

  const vertexAt = (corner: number, out: Vector3): Vector3 => {
    const vertexIndex = indexAttribute ? indexAttribute.getX(corner) : corner;
    return readVertex(vertexIndex, out);
  };

  const triangleCount = Math.floor((indexAttribute?.count ?? position.count) / 3);
  if (triangleCount === 0) return new Float32Array(0);

  const kept: number[] = [];
  const cdf: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const cross = new Vector3();
  let totalArea = 0;

  for (let i = 0; i < triangleCount; i += 1) {
    vertexAt(i * 3, a);
    vertexAt(i * 3 + 1, b);
    vertexAt(i * 3 + 2, c);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    cross.crossVectors(ab, ac);
    const length = cross.length();
    const area = length * 0.5;
    if (area === 0) continue;

    if (options.triangleFilter) {
      const centroidY = (a.y + b.y + c.y) / 3;
      const normalY = cross.y / length;
      const firstVertex = indexAttribute ? indexAttribute.getX(i * 3) : i * 3;
      const part = partAttribute ? partAttribute.getX(firstVertex) : 1;
      if (!options.triangleFilter(centroidY, normalY, part)) continue;
    }

    totalArea += area;
    kept.push(i);
    cdf.push(totalArea);
  }

  const out = new Float32Array(count * 3);
  if (totalArea === 0) return out;

  for (let s = 0; s < count; s += 1) {
    const target = random() * totalArea;
    let lo = 0;
    let hi = kept.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }

    const triangle = kept[lo];
    vertexAt(triangle * 3, a);
    vertexAt(triangle * 3 + 1, b);
    vertexAt(triangle * 3 + 2, c);

    let u = random();
    let v = random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const su = Math.sqrt(u);
    const o = s * 3;
    out[o] = a.x + su * ((1 - v) * (b.x - a.x) + v * (c.x - a.x));
    out[o + 1] = a.y + su * ((1 - v) * (b.y - a.y) + v * (c.y - a.y));
    out[o + 2] = a.z + su * ((1 - v) * (b.z - a.z) + v * (c.z - a.z));
  }

  return out;
}

export function computeBounds(positions: Float32Array): Bounds3 {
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

  if (!Number.isFinite(minX)) {
    const zero = { x: 0, y: 0, z: 0 };
    return { min: zero, max: { ...zero } };
  }
  return { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };
}

const COLOR_STOPS: Array<[number, [number, number, number]]> = [
  [0, [37, 99, 235]],
  [0.45, [34, 211, 238]],
  [0.75, [250, 204, 21]],
  [1, [251, 113, 133]],
];

function heightColor(t: number): [number, number, number] {
  const clamped = Math.min(Math.max(t, 0), 1);
  for (let i = 0; i < COLOR_STOPS.length - 1; i += 1) {
    const [t0, c0] = COLOR_STOPS[i];
    const [t1, c1] = COLOR_STOPS[i + 1];
    if (clamped <= t1) {
      const k = (clamped - t0) / Math.max(t1 - t0, 1e-6);
      return [
        (c0[0] + (c1[0] - c0[0]) * k) / 255,
        (c0[1] + (c1[1] - c0[1]) * k) / 255,
        (c0[2] + (c1[2] - c0[2]) * k) / 255,
      ];
    }
  }
  return [1, 1, 1];
}

export function buildPointCloud(positions: Float32Array): PointCloudData {
  const bounds = computeBounds(positions);
  const height = Math.max(bounds.max.y - bounds.min.y, 1e-6);
  const colors = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const t = (positions[i + 1] - bounds.min.y) / height;
    const [r, g, b] = heightColor(t);
    colors[i] = r;
    colors[i + 1] = g;
    colors[i + 2] = b;
  }
  return {
    positions,
    colors,
    count: positions.length / 3,
    bounds,
  };
}
