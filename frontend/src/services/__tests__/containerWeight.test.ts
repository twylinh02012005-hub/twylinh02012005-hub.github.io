import { describe, expect, it } from 'vitest';
import { MAX_GROSS, payloadOf, RANDOM_WEIGHT, snapWeight, TARE, WEIGHT_PRESETS } from '../containerWeight';

describe.each([20, 40] as const)('khối lượng container %i ft', (feet) => {
  it('các mức chọn nhanh tăng dần từ vỏ rỗng, nằm trong giới hạn, và thanh kéo dừng được ở từng mức', () => {
    const weights = WEIGHT_PRESETS[feet].map(([weight]) => weight);
    expect(weights[0]).toBe(TARE[feet]);
    expect(weights).toEqual([...weights].sort((a, b) => a - b));
    expect(Math.max(...weights)).toBeLessThanOrEqual(MAX_GROSS);
    expect(weights.map((w) => snapWeight(w, feet))).toEqual(weights);
  });
  it('thanh kéo chẵn nửa tấn, hai đầu là vỏ rỗng và khối lượng tối đa', () => {
    expect([0, 14.2, 14.3, 99].map((w) => snapWeight(w, feet))).toEqual([TARE[feet], 14, 14.5, MAX_GROSS]);
    expect(snapWeight(MAX_GROSS, feet)).toBe(MAX_GROSS);
  });
  it('phần hàng là phần còn lại sau khi trừ vỏ; dải ngẫu nhiên không nhẹ hơn vỏ', () => {
    expect(payloadOf(TARE[feet], feet)).toBe(0);
    expect(payloadOf(14, feet)).toBe(feet === 20 ? 11.7 : 10.2);
    expect(RANDOM_WEIGHT.min).toBeGreaterThanOrEqual(TARE[feet]);
    expect(RANDOM_WEIGHT.max).toBeLessThanOrEqual(MAX_GROSS);
  });
});
