import { describe, expect, it } from 'vitest';
import { gzAreaPath, gzLinePath, gzScale } from '../../components/charts/gzGeometry';
import { formatFixed } from '../../utils/math';
import { angleTicks, chartFrame, labelBaseline, linePath, minorTicks, niceAxis, steadyAxis } from '../chartScale';
import { criterionDigits } from '../criteria';

describe('trục đồ thị', () => {
  it.each([[0, 6.3], [-0.4, 2.1], [-13500, 42000], [0, 0.62], [-3, -1]])('khoảng %d đến %d: vạch tròn số, đủ phủ dữ liệu', (lo, hi) => {
    const axis = niceAxis(lo, hi);
    // Cho phép vượt không quá 2 % một bước.
    expect(axis.from).toBeLessThanOrEqual(lo + 0.02 * axis.step);
    expect(axis.to).toBeGreaterThanOrEqual(hi - 0.02 * axis.step);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(3);
    expect(axis.ticks.length).toBeLessThanOrEqual(9);
    for (const tick of axis.ticks) expect(Math.abs(tick / axis.step - Math.round(tick / axis.step))).toBeLessThan(1e-9);
  });

  it('khoảng chứa 0 thì luôn có đúng vạch 0, không phải -0', () => {
    for (const [lo, hi] of [[-1.3, 5], [-0.05, 0.2], [-900, 100]]) {
      const zero = niceAxis(lo, hi).ticks.filter((t) => t === 0);
      expect(zero).toHaveLength(1);
      expect(Object.is(zero[0], 0)).toBe(true);
    }
  });

  it('sai lệch rất nhỏ dưới 0 không thêm cả một bước vào trục', () => {
    expect(niceAxis(-0.001, 9.4).from).toBe(0);
    expect(niceAxis(-0.5, 9.4).from).toBeLessThan(0);
  });

  it('ô nhỏ chia đều ô lớn, tròn số, không trùng vạch lớn; hình quá nhỏ thì bớt vạch', () => {
    const px = (scale: number) => (v: number) => v * scale;
    expect(minorTicks([0, 10, 20], { from: 0, to: 20 }, px(6))).toEqual([2, 4, 6, 8, 12, 14, 16, 18]);
    expect(minorTicks([0, 2, 4], { from: 0, to: 4 }, px(40))).toEqual([0.5, 1, 1.5, 2.5, 3, 3.5]);
    expect(minorTicks([-2, 0], { from: -2, to: 0 }, px(8))).toEqual([-1]);
    expect(minorTicks([0, 10], { from: 0, to: 10 }, px(1))).toEqual([]);
    // Trục bắt đầu trước vạch lớn đầu tiên, vd. sức bền dọc từ −4 m.
    expect(minorTicks([0, 20], { from: -6, to: 20 }, px(5))).toEqual([-5, 5, 10, 15]);
  });

  it('dữ liệu phẳng vẫn ra trục dùng được', () => {
    const { from, to, ticks } = niceAxis(0, 0);
    expect(to).toBeGreaterThan(from);
    expect(ticks.every(Number.isFinite)).toBe(true);
  });

  it('khung hẹp thì vạch góc thưa hơn, số không chạm nhau', () => {
    expect(angleTicks({ from: 0, to: 70 }, 700)).toEqual([0, 10, 20, 30, 40, 50, 60, 70]);
    expect(angleTicks({ from: 0, to: 80 }, 240)).toEqual([0, 20, 40, 60, 80]);
    expect(angleTicks({ from: -25, to: 60 }, 280)).toEqual([-20, 0, 20, 40, 60]);
  });

  it('đổi giá trị sang px: trục đứng hướng lên, bỏ điểm không có trị số', () => {
    const frame = chartFrame(120, 60, { left: 10, right: 10, top: 5, bottom: 5 }, { from: 0, to: 100 }, { from: 0, to: 10 });
    expect([frame.x(0), frame.x(100), frame.y(0), frame.y(10)]).toEqual([10, 110, 55, 5]);
    expect(linePath(frame, [[0, NaN], [50, 5], [100, 10]])).toBe('M60.0,30.0L110.0,5.0');
  });
});

describe('hình đường cong GZ', () => {
  const line = { label: 'GZ', color: '#000', fn: (a: number) => Math.sin((a * Math.PI) / 90) };
  it('không đường nào vượt ra ngoài khung', () => {
    const steep = { label: 'tiếp tuyến', color: '#000', fn: (a: number) => a / 10, to: 65 };
    const scale = gzScale([line], { from: 0, to: 70 }, 600, 240, 12);
    const ys = [...gzLinePath(steep, scale).matchAll(/,([\d.-]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(scale.frame.pad.top - 0.1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(240 - scale.frame.pad.bottom + 0.1);
  });
  it('vùng diện tích là một đường khép kín', () => {
    const scale = gzScale([line], { from: 0, to: 70 }, 600, 240, 12);
    const d = gzAreaPath({ label: 'a', color: '#000', from: 0, to: 30, upper: line.fn, lower: () => 0 }, scale);
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.endsWith('Z')).toBe(true);
  });
});

it('trị số chưa đạt không bị làm tròn thành bằng yêu cầu', () => {
  const digits = criterionDigits('m');
  expect(formatFixed(0.149, digits)).not.toBe(formatFixed(0.15, digits));
  expect(formatFixed(0.0897, criterionDigits('m·rad'))).toBe('0,090');
  expect(criterionDigits('°')).toBe(1);
});

describe('trục giữ yên khi số đổi liên tục', () => {
  it('còn vừa thì giữ nguyên, vượt ra ngoài hoặc còn quá nhỏ thì chia lại', () => {
    const held = niceAxis(0, 6);
    expect(steadyAxis(null, 0, 6)).toEqual(held);
    expect(steadyAxis(held, 0, 4.2)).toBe(held);
    expect(steadyAxis(held, 0, 9).to).toBeGreaterThanOrEqual(9);
    expect(steadyAxis(held, 0, 1)).toEqual(niceAxis(0, 1));
    expect(steadyAxis(held, -2, 5).from).toBeLessThanOrEqual(-2);
  });
});

it('nhãn nằm trên điểm khi còn chỗ, chạm đường phía trên thì xuống dưới điểm', () => {
  expect(labelBaseline(200, 40, 12)).toBeLessThan(200);
  expect(labelBaseline(50, 40, 12)).toBeGreaterThan(50 + 12);
});
