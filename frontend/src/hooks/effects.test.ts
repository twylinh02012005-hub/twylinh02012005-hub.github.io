import { describe, expect, it } from 'vitest';
import type { CargoContainer } from '../services/stowage';
import { justLanded } from './useBayDiagram';
import { leavingItems } from './usePresence';

describe('giữ mục vừa đóng để chạy hiệu ứng', () => {
  const key = (item: { id: string }) => item.id;
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id }));

  it('chỉ giữ mục đã mất', () => {
    expect(leavingItems([a, b], [b], [], key)).toEqual([a]);
    expect(leavingItems([a], [a, b], [], key)).toEqual([]);
  });

  it('mở lại trong lúc đang đóng thì không hiện hai bản', () => {
    expect(leavingItems([b], [a, b], [a], key)).toEqual([]);
  });

  it('đóng liên tiếp thì giữ cả hai, lấy bản mới nhất của mỗi mục', () => {
    expect(leavingItems([b, c], [c], [a], key)).toEqual([a, b]);
    const moved = { ...a, x: 5 };
    expect(leavingItems([moved], [], [a], key)).toEqual([moved]);
  });
});

describe('container vừa hạ xuống', () => {
  const box = (id: number, over: Partial<CargoContainer> = {}): CargoContainer =>
    ({ id, bay: 3, row: 4, tier: 0, zone: 'deck', port: 'danang', weight: 14, shade: 0, feet: 40, ...over });

  it('một container mới hoặc vừa chuyển chỗ thì có hiệu ứng', () => {
    expect([...justLanded([box(1)], [box(1), box(2, { row: 5 })])]).toEqual([2]);
    expect([...justLanded([box(1)], [box(1, { row: 6 })])]).toEqual([1]);
  });

  it('nạp cả phương án hoặc dỡ hàng thì không', () => {
    const many = Array.from({ length: 50 }, (_, i) => box(i + 1));
    expect(justLanded([], many).size).toBe(0);
    expect(justLanded(many, many.slice(1)).size).toBe(0);
  });
});
