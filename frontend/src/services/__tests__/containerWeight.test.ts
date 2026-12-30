import { describe, expect, it } from 'vitest';
import { MAX_GROSS, RANDOM_WEIGHT, snapWeight, TARE } from '../containerWeight';

describe.each([20, 40] as const)('khối lượng container %i ft', (feet) => {
  it('thanh kéo chẵn nửa tấn, hai đầu là vỏ rỗng và khối lượng tối đa', () => {
    expect([0, 14.2, 14.3, 99].map((w) => snapWeight(w, feet))).toEqual([TARE[feet], 14, 14.5, MAX_GROSS]);
    expect(snapWeight(MAX_GROSS, feet)).toBe(MAX_GROSS);
  });
  it('dải ngẫu nhiên không nhẹ hơn vỏ rỗng, không quá khối lượng tối đa', () => {
    expect(RANDOM_WEIGHT.min).toBeGreaterThanOrEqual(TARE[feet]);
    expect(RANDOM_WEIGHT.max).toBeLessThanOrEqual(MAX_GROSS);
  });
});
