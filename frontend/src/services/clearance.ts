import { Euler, Matrix4, type BufferGeometry } from 'three';

// Cùng thứ tự quay XYZ với shipHolder. Đáy phẳng nên chỉ cần tìm đỉnh thấp nhất.
export function hullClearance(hull: BufferGeometry, sinkY: number, trim: number, heel: number, bedY: number) {
  const vertices = hull.getAttribute('position');
  const m = new Matrix4().makeRotationFromEuler(new Euler(trim, 0, heel)).elements;
  let lowest = Infinity;
  for (let i = 0; i < vertices.count; i++) {
    const y = m[1]*vertices.getX(i) + m[5]*vertices.getY(i) + m[9]*vertices.getZ(i);
    lowest = Math.min(lowest, y);
  }
  return Number.isFinite(lowest) ? lowest + sinkY - bedY : null;
}
