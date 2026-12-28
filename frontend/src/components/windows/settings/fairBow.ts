import { FORECASTLE, FOREFOOT } from '../../../services/containerShip';

interface ProfilePoint { z: number; y: number }

/** Mép trên của thân tàu ở hình chiếu đứng: mép boong, rồi bậc lên thành chắn sóng của boong mũi. */
export function sheerLine(deck: ProfilePoint[]): ProfilePoint[] {
  const { z0, railY } = FORECASTLE;
  const aft = deck.filter((p) => p.z < z0);
  return [
    ...aft,
    { z: z0, y: aft[aft.length - 1].y },
    { z: z0, y: railY(z0) },
    ...deck.filter((p) => p.z > z0).map(({ z }) => ({ z, y: railY(z) })),
  ];
}

/**
 * Đường ki và sống mũi cho hình chiếu đứng, từ lái tới mép boong mũi: sống mũi thẳng đứng,
 * chân mũi lượn theo cung một phần tư elip. Lưới 3D có cùng dáng nhưng thưa điểm nên vẽ lại cho trơn.
 */
export function fairBow(keel: ProfilePoint[], tip: ProfilePoint): ProfilePoint[] {
  const start = tip.z - FOREFOOT.length;
  const aft = keel.filter((p) => p.z < start).map(({ z, y }) => ({ z, y }));
  const base = aft[aft.length - 1].y;
  const foot = Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * (Math.PI / 2);
    return { z: start + FOREFOOT.length * Math.sin(angle), y: base + FOREFOOT.height * (1 - Math.cos(angle)) };
  });
  return [...aft, ...foot, { z: tip.z, y: tip.y }];
}

export type Point = [number, number];

/** Khoảng cách tối thiểu giữa các điểm điều khiển của mép boong (m), đủ xa để má mũi và góc lái cong đều. */
const EDGE_SPACING = 2.2;

/**
 * Điểm điều khiển mép boong ở mặt bằng, từ góc lái tới sống mũi. Lưới 3D nối thẳng các trạm cách nhau hơn 1 m
 * nên mũi trông gãy khúc và mạn trước hơi lõm. Lấy bao lồi của các trạm rồi vẽ bằng `splineAround`.
 */
export function fairDeckEdge(deck: Array<{ z: number; half: number }>): Point[] {
  const hull: Point[] = [];
  for (const { z, half } of deck) {
    while (hull.length > 1) {
      const [a, b] = hull.slice(-2);
      if ((b[0] - a[0]) * (half - a[1]) - (b[1] - a[1]) * (z - a[0]) < 0) break;
      hull.pop();
    }
    hull.push([z, half]);
  }
  const tip = hull[hull.length - 1];
  const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) >= EDGE_SPACING;
  const edge = [hull[0]];
  for (const point of hull) if (far(point, edge[edge.length - 1]) && far(point, tip)) edge.push(point);
  return [...edge, tip];
}

/** B-spline bậc hai: các đoạn cong nối trơn tại trung điểm giữa hai điểm điều khiển, bắt đầu và kết thúc đúng hai đầu. */
export function splineAround(points: Point[]): Array<[from: Point, control: Point, to: Point]> {
  const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const last = points.length - 1;
  return points.slice(1, -1).map((control, i) => [
    i === 0 ? points[0] : middle(points[i], control),
    control,
    i + 2 === last ? points[last] : middle(control, points[i + 2]),
  ]);
}

/** Nối các điểm bằng đường cong Catmull–Rom hướng tâm, trả về các lệnh `C` của SVG (điểm đầu đã được vẽ tới). */
export function curveThrough(points: Point[]): string {
  const gap = (a: Point, b: Point) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-6;
  const at = ([a, b]: Point) => `${a.toFixed(2)} ${b.toFixed(2)}`;
  return points.slice(1).map((p2, i) => {
    const p1 = points[i];
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const [d1, d2, d3] = [gap(p0, p1), gap(p1, p2), gap(p2, p3)];
    const handle = (near: Point, far: Point, back: Point, d: number): Point => [0, 1].map((k) =>
      (d * d * far[k] - d2 * d2 * back[k] + (2 * d * d + 3 * d * d2 + d2 * d2) * near[k]) / (3 * d * (d + d2))) as Point;
    const c1 = i > 0 ? handle(p1, p2, p0, d1) : p1;
    const c2 = i + 2 < points.length ? handle(p2, p1, p3, d3) : p2;
    return `C${at(c1)} ${at(c2)} ${at(p2)}`;
  }).join('');
}
