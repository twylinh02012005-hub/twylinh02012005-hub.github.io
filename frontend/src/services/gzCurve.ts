import type { KnPoint } from '../types/ship';

/**
 * Đường cong cánh tay đòn hồi phục GZ(φ) dựng từ bảng KN (đường cong
 * Cross-curves) tại lượng chiếm nước hiện tại:
 *
 *   GZ(φ) = KN(φ) − KG_f·sinφ − TCG·cosφ
 *
 * - KN nội suy bằng spline bậc ba tự nhiên qua các điểm 0°, 5°, …, 80°.
 * - KG_f là KG đã hiệu chỉnh mặt thoáng (KG + FSC).
 * - TCG ≠ 0 (hàng lệch mạn) làm GZ giảm một lượng TCG·cosφ về phía nghiêng.
 * - Tàu đối xứng: KN(−φ) = −KN(φ).
 */

const DEG = Math.PI / 180;

interface Spline {
  xs: number[];
  ys: number[];
  m: number[];
}

/** Spline bậc ba tự nhiên (đạo hàm bậc hai bằng 0 ở hai đầu). */
function naturalSpline(xs: number[], ys: number[]): Spline {
  const n = xs.length;
  const m = new Array<number>(n).fill(0);
  if (n < 3) return { xs, ys, m };
  const h = xs.slice(1).map((x, i) => x - xs[i]);
  const alpha = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i += 1) {
    alpha[i] = (3 / h[i]) * (ys[i + 1] - ys[i]) - (3 / h[i - 1]) * (ys[i] - ys[i - 1]);
  }
  const l = new Array<number>(n).fill(1);
  const mu = new Array<number>(n).fill(0);
  const z = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i += 1) {
    l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1];
    mu[i] = h[i] / l[i];
    z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
  }
  // c = đạo hàm bậc hai / 2
  const c = new Array<number>(n).fill(0);
  for (let j = n - 2; j >= 0; j -= 1) {
    c[j] = z[j] - mu[j] * c[j + 1];
  }
  for (let i = 0; i < n; i += 1) m[i] = 2 * c[i];
  return { xs, ys, m };
}

function evalSpline(spline: Spline, x: number): number {
  const { xs, ys, m } = spline;
  const n = xs.length;
  if (n === 0) return 0;
  if (n === 1) return ys[0];
  if (x <= xs[0]) return ys[0] + ((ys[1] - ys[0]) / (xs[1] - xs[0])) * (x - xs[0]);
  if (x >= xs[n - 1]) {
    return ys[n - 1] + ((ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2])) * (x - xs[n - 1]);
  }
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i += 1;
  const h = xs[i + 1] - xs[i];
  const a = (xs[i + 1] - x) / h;
  const b = (x - xs[i]) / h;
  return (
    a * ys[i] +
    b * ys[i + 1] +
    ((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * (h * h) / 6
  );
}

export interface GzCurve {
  kgf: number;
  tcg: number;
  /** KN(φ), φ tính bằng độ, đối xứng lẻ. */
  kn: (angleDeg: number) => number;
  /** GZ(φ) có kể TCG. */
  gz: (angleDeg: number) => number;
  /** GZ(φ) với TCG = 0 (tàu cân bằng ngang). */
  gzUpright: (angleDeg: number) => number;
  maxAngle: number;
}

export function buildGzCurve(points: KnPoint[], kgf: number, tcg: number): GzCurve {
  const sorted = [...points].sort((a, b) => a.angle - b.angle);
  const spline = naturalSpline(
    sorted.map((p) => p.angle),
    sorted.map((p) => p.kn),
  );
  const kn = (angle: number): number =>
    angle < 0 ? -evalSpline(spline, -angle) : evalSpline(spline, angle);
  const gzUpright = (angle: number): number => kn(angle) - kgf * Math.sin(angle * DEG);
  const gz = (angle: number): number => gzUpright(angle) - tcg * Math.cos(angle * DEG);
  return { kgf, tcg, kn, gz, gzUpright, maxAngle: sorted[sorted.length - 1]?.angle ?? 0 };
}

/**
 * Tích phân f(φ) dφ (φ theo radian) bằng quy tắc Simpson 1/3 với bước 0,5°:
 *   A = h/3 · [y₀ + 4y₁ + 2y₂ + 4y₃ + … + yₙ]
 */
export function simpson(f: (angleDeg: number) => number, fromDeg: number, toDeg: number): number {
  if (toDeg <= fromDeg) return 0;
  let n = Math.max(2, Math.ceil((toDeg - fromDeg) / 0.5));
  if (n % 2 === 1) n += 1;
  const hDeg = (toDeg - fromDeg) / n;
  let sum = f(fromDeg) + f(toDeg);
  for (let i = 1; i < n; i += 1) {
    sum += (i % 2 === 1 ? 4 : 2) * f(fromDeg + i * hDeg);
  }
  return ((hDeg * DEG) / 3) * sum;
}

/** Góc đầu tiên trong [from, to] mà f(φ) đổi dấu (quét 0,25° rồi chia đôi). NaN nếu không có. */
export function firstRoot(f: (angleDeg: number) => number, fromDeg: number, toDeg: number): number {
  const step = 0.25;
  let a = fromDeg;
  let fa = f(a);
  if (Math.abs(fa) < 1e-9) return a;
  // Bước cuối cắt đúng tại toDeg, vì khoảng quét thường không chia hết cho 0,25°.
  while (a < toDeg - 1e-9) {
    const b = Math.min(a + step, toDeg);
    const fb = f(b);
    if (fa * fb <= 0) {
      let lo = a;
      let hi = b;
      let flo = fa;
      for (let i = 0; i < 40; i += 1) {
        const mid = (lo + hi) / 2;
        const fm = f(mid);
        if (flo * fm <= 0) {
          hi = mid;
        } else {
          lo = mid;
          flo = fm;
        }
      }
      return (lo + hi) / 2;
    }
    a = b;
    fa = fb;
  }
  return Number.NaN;
}

/** Điểm GZ lớn nhất (quét 0,25°). */
export function maxOf(f: (angleDeg: number) => number, fromDeg: number, toDeg: number): { angle: number; value: number } {
  let best = { angle: fromDeg, value: f(fromDeg) };
  for (let a = fromDeg; a < toDeg - 1e-9;) {
    a = Math.min(a + 0.25, toDeg);
    const v = f(a);
    if (v > best.value) best = { angle: a, value: v };
  }
  return best;
}
