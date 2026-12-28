import { expect, test } from 'vitest';
import { fairDeckEdge, splineAround, type Point } from '../../components/windows/settings/fairBow';
import { buildDisplayHull } from '../containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../hull';

test('mép boong trên bản vẽ két trơn, lồi và bám vỏ tàu 3D', () => {
  const position = buildDisplayHull().geometry.getAttribute('position');
  const loop = 2 * HULL_SECTION_POINTS - 1;
  const deck = Array.from({ length: HULL_STATIONS }, (_, i) => {
    const vertex = i * loop + loop - 1;
    return { z: position.getZ(vertex), half: Math.abs(position.getX(vertex)) };
  });
  const edge = fairDeckEdge(deck);
  // Vẽ khép vòng qua sống mũi như trên bản vẽ, rồi lấy phần một mạn.
  const around: Point[] = [...edge, ...[...edge].reverse().map(([z, half]): Point => [z, -half])];
  const curve = splineAround(around).flatMap(([a, b, c]) => Array.from({ length: 21 }, (_, i): Point => {
    const t = i / 20;
    return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]) as Point;
  })).filter(([, half]) => half >= 0);

  const distance = ([x, y]: Point, a: Point, b: Point) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  };
  const worst = Math.max(...deck.map(({ z, half }) =>
    Math.min(...curve.slice(1).map((point, i) => distance([z, half], curve[i], point)))));
  expect(worst).toBeLessThan(0.3);

  expect(curve[0][0]).toBeCloseTo(-75, 5);
  expect(Math.max(...curve.map(([z]) => z))).toBeCloseTo(75, 1);
  const slopes = edge.slice(1).map(([z, half], i) => (half - edge[i][1]) / (z - edge[i][0]));
  slopes.slice(1).forEach((slope, i) => expect(slope).toBeLessThan(slopes[i]));
});
