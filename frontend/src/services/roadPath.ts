/** Điểm trên mặt bằng cảng (m). */
export type Spot = [x: number, z: number];

/** Phần chiều dài ở mỗi đầu khúc cua dùng để đánh lái vào và trả lái ra. */
const EASE = 0.3;

/** Tỷ lệ góc đã quay sau `u` phần chiều dài: độ cong tăng tuyến tính, giữ nguyên, rồi giảm tuyến tính về 0. */
function turned(u: number): number {
  const peak = 1 / (1 - EASE);
  if (u < EASE) return (peak * u * u) / (2 * EASE);
  if (u > 1 - EASE) return 1 - (peak * (1 - u) ** 2) / (2 * EASE);
  return peak * (u - EASE / 2);
}

/**
 * Khúc cua từ `from` tới `to`, quay tổng cộng `angle` radian (dương là quay từ +x sang +z).
 * Hai đầu tiếp tuyến với đoạn thẳng và có độ cong bằng 0 nên xe không bị gãy hướng.
 */
export function bend([x0, z0]: Spot, [x1, z1]: Spot, angle: number): Spot[] {
  const chord = Math.hypot(x1 - x0, z1 - z0);
  const start = Math.atan2(z1 - z0, x1 - x0) - angle / 2;
  // Mỗi bước dài khoảng 1 m.
  const steps = Math.round((chord * Math.abs(angle)) / (2 * Math.sin(Math.abs(angle) / 2)));
  const path: Spot[] = [[0, 0]];
  for (let i = 0; i < steps; i += 1) {
    const heading = start + angle * turned((i + 0.5) / steps);
    path.push([path[i][0] + Math.cos(heading), path[i][1] + Math.sin(heading)]);
  }
  const scale = chord / Math.hypot(...path[steps]);
  return path.map(([x, z], i): Spot => (i === steps ? [x1, z1] : [x0 + x * scale, z0 + z * scale]));
}

/** Chuyển từ làn này sang làn kia, cả hai chạy dọc theo z; độ cong ở hai đầu cũng bằng 0. */
export function shiftLane([x0, z0]: Spot, [x1, z1]: Spot): Spot[] {
  const steps = Math.ceil(Math.abs(z1 - z0));
  return Array.from({ length: steps + 1 }, (_, i): Spot => {
    const t = i / steps;
    return [x0 + (x1 - x0) * t ** 3 * (10 - 15 * t + 6 * t * t), z0 + (z1 - z0) * t];
  });
}

/** Đường song song, cách chuỗi điểm `offset` mét sang bên. */
export function beside(points: Spot[], offset: number): Spot[] {
  return points.map(([x, z], i): Spot => {
    const [ax, az] = points[Math.max(0, i - 1)];
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)];
    const size = Math.hypot(bx - ax, bz - az);
    return [x + ((bz - az) / size) * offset, z - ((bx - ax) / size) * offset];
  });
}

/** Tra vị trí trên tuyến theo quãng đường đã đi (m). */
export function buildRoute(points: Spot[]) {
  const sums = [0];
  for (let i = 1; i < points.length; i += 1) {
    sums.push(sums[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const at = (s: number): Spot => {
    let i = 1;
    while (i < sums.length - 1 && sums[i] < s) i += 1;
    const t = (s - sums[i - 1]) / (sums[i] - sums[i - 1]);
    const [x0, z0] = points[i - 1];
    const [x1, z1] = points[i];
    return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
  };
  /** Quãng đường tới điểm nằm trên một đoạn thẳng dọc theo z. */
  const distanceAt = (x: number, z: number): number => {
    const i = points.findIndex(([px, pz], k) => k > 0 && Math.abs(px - x) < 1e-6 && Math.abs(points[k - 1][0] - x) < 1e-6
      && (pz - z) * (points[k - 1][1] - z) <= 0);
    return sums[i - 1] + Math.abs(z - points[i - 1][1]);
  };
  return { points, length: sums[sums.length - 1], at, distanceAt };
}
