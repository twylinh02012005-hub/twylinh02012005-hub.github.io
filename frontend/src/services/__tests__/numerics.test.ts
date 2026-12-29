import { describe, expect, it } from 'vitest';
import { buildGzCurve, firstRoot, maxOf, simpson } from '../gzCurve';
import { convexHull, polygonProperties, type Point2 } from '../hydrostatics';
import { distributionFactor } from '../longitudinalStrength';
import { mulberry } from './random';

const DEG = Math.PI / 180;

describe('simpson', () => {
  it('đúng tuyệt đối với đa thức bậc ba, tích phân theo radian', () => {
    const f = (a: number) => (a * DEG) ** 3 - 2 * (a * DEG) + 1;
    const F = (a: number) => (a * DEG) ** 4 / 4 - (a * DEG) ** 2 + a * DEG;
    for (const [from, to] of [[0, 40], [-17.3, 22.9], [3, 3.1]]) expect(simpson(f, from, to)).toBeCloseTo(F(to) - F(from), 12);
  });
  it('khoảng rỗng hoặc ngược cho 0', () => expect([simpson(() => 1, 5, 5), simpson(() => 1, 6, 5)]).toEqual([0, 0]));
  it('chia khoảng làm hai không đổi kết quả', () => {
    const f = (a: number) => Math.sin(a * DEG);
    expect(simpson(f, 0, 13.3) + simpson(f, 13.3, 40)).toBeCloseTo(simpson(f, 0, 40), 9);
  });
});

describe('firstRoot', () => {
  it('lấy nghiệm đầu tiên, cả chiều lên lẫn chiều xuống', () => {
    expect(firstRoot((a) => (a - 7.31) * (a - 30), 0, 60)).toBeCloseTo(7.31, 9);
    expect(firstRoot((a) => 12.6 - a, 0, 60)).toBeCloseTo(12.6, 9);
  });
  it('nghiệm nằm đúng hai đầu khoảng', () => {
    expect(firstRoot((a) => a - 5, 5, 60)).toBe(5);
    expect(firstRoot((a) => a - 60, 5, 60)).toBeCloseTo(60, 9);
  });
  it('nghiệm trong đoạn lẻ cuối khoảng, ngắn hơn một bước quét', () => {
    expect(firstRoot((a) => a - 10.3, 0.1, 10.32)).toBeCloseTo(10.3, 9);
    expect(firstRoot((a) => a - 1.15, 1.1, 1.2)).toBeCloseTo(1.15, 9);
  });
  it('không có nghiệm, hoặc nghiệm ngoài khoảng, thì NaN', () => {
    expect(firstRoot(() => 1, 0, 60)).toBeNaN();
    expect(firstRoot((a) => a - 10.33, 0.1, 10.32)).toBeNaN();
  });
});

describe('maxOf', () => {
  it('đỉnh bên trong, ở đầu và ở cuối khoảng lẻ', () => {
    expect(maxOf((a) => -((a - 30) ** 2), 0, 60)).toEqual({ angle: 30, value: -0 });
    expect(maxOf((a) => -a, 2, 60).angle).toBe(2);
    expect(maxOf((a) => a, 0.1, 10.32)).toEqual({ angle: 10.32, value: 10.32 });
  });
});

describe('đường GZ', () => {
  const points = [0, 10, 20, 30, 40].map((angle) => ({ angle, kn: 9 * Math.sin(angle * DEG), gz: 0 }));
  it('đi qua các điểm KN, đối xứng lẻ khi tàu cân ngang', () => {
    const c = buildGzCurve([...points].reverse(), 8, 0);
    for (const p of points) expect(c.kn(p.angle)).toBeCloseTo(p.kn, 9);
    for (const a of [3, 17, 38]) expect(c.gz(-a)).toBeCloseTo(-c.gz(a), 12);
    expect(c.maxAngle).toBe(40);
  });
  it('lệch trọng tâm ngang trừ đi TCG·cosφ', () => {
    const c = buildGzCurve(points, 8, 0.2);
    for (const a of [0, 15, 30]) expect(c.gz(a)).toBeCloseTo(c.gzUpright(a) - 0.2 * Math.cos(a * DEG), 12);
  });
});

describe('đa giác', () => {
  const rect: Point2[] = [[2, 1], [8, 1], [8, 5], [2, 5]];
  it('hình chữ nhật 6 × 4 lệch gốc: diện tích, trọng tâm, quán tính quanh trọng tâm', () => {
    const p = polygonProperties(rect);
    expect([p.area, p.cu, p.cv]).toEqual([24, 5, 3]);
    expect(p.iu).toBeCloseTo((6 * 4 ** 3) / 12, 9);
    expect(p.iv).toBeCloseTo((4 * 6 ** 3) / 12, 9);
  });
  it('chiều đi của các đỉnh không ảnh hưởng', () => expect(polygonProperties([...rect].reverse())).toEqual(polygonProperties(rect)));
  it('dưới 3 đỉnh hoặc thẳng hàng thì bằng 0', () => {
    for (const p of [[], [[0, 0], [1, 1]], [[0, 0], [1, 1], [2, 2]]] as Point2[][]) expect(polygonProperties(p).area).toBe(0);
  });

  it('bao lồi bỏ điểm trong, điểm trùng và điểm trên cạnh', () => {
    const hull = convexHull([...rect, [5, 3], [5, 1], [2, 1], [8, 3]]);
    expect(hull).toHaveLength(4);
    expect(polygonProperties(hull).area).toBe(24);
  });
  it('bao lồi của điểm ngẫu nhiên chứa mọi điểm', () => {
    const random = mulberry(11);
    const points = Array.from({ length: 300 }, (): Point2 => [random() * 10, random() * 4]);
    const hull = convexHull(points);
    const outside = points.filter(([u, v]) => hull.some(([u0, v0], i) => {
      const [u1, v1] = hull[(i + 1) % hull.length];
      return (u1 - u0) * (v - v0) - (v1 - v0) * (u - u0) < -1e-9;
    }));
    expect(outside).toEqual([]);
  });
});

it('hệ số phân bố mômen: 0 ở hai đầu, 1 trong khoảng 0,4–0,65 L, liên tục ở chỗ nối', () => {
  expect([-0.1, 0, 1, 1.1].map(distributionFactor)).toEqual([0, 0, 0, 0]);
  expect([0.4, 0.5, 0.65].map(distributionFactor)).toEqual([1, 1, 1]);
  expect(distributionFactor(0.2)).toBeCloseTo(0.5, 12);
  expect(distributionFactor(0.825)).toBeCloseTo(0.5, 12);
  for (const x of [0.4, 0.65]) expect(distributionFactor(x - 1e-9)).toBeCloseTo(distributionFactor(x + 1e-9), 6);
});
