import { describe, expect, it } from 'vitest';
import { describeChange, type ShipState } from '../changeSummary';

const ship = (over: Partial<ShipState> = {}): ShipState => ({ displacement: 10_000, draftStern: 6, draftBow: 5, gm: 1.5, heelDeg: 0, ...over });

describe('câu tóm tắt trong nhật ký', () => {
  it('xếp hàng: nặng thêm, chìm thêm, GM giảm, nghiêng về mạn nào', () => {
    expect(describeChange(ship(), ship({ displacement: 10_014, draftStern: 6.02, draftBow: 5.02, gm: 1.45, heelDeg: -0.4 })))
      .toBe('Nặng thêm 14 t, chìm thêm 2 cm, GM giảm 0,05 m, nghiêng trái 0,4°');
  });
  it('dỡ hàng thì ngược lại, tàu hết nghiêng thì nói thẳng lại', () => {
    expect(describeChange(ship({ heelDeg: 1 }), ship({ displacement: 9_000, draftStern: 5.5, draftBow: 4.5, gm: 1.7 })))
      .toBe('Nhẹ đi 1.000 t, nổi lên 50 cm, GM tăng 0,2 m, tàu thẳng lại');
  });
  it('GM âm thì chỉ nói mất ổn định, không nêu góc nghiêng', () => {
    expect(describeChange(ship(), ship({ gm: -0.2, heelDeg: 30 }))).toBe('Tàu mất ổn định');
    expect(describeChange(ship({ gm: -0.2 }), ship({ gm: -0.3 }))).toBe('Tàu vẫn mất ổn định');
    expect(describeChange(ship({ gm: -0.2 }), ship())).toBe('Tàu ổn định trở lại');
  });
  it('thay đổi quá nhỏ thì nói gần như không đổi', () => {
    expect(describeChange(ship(), ship({ displacement: 10_000.2, gm: 1.501 }))).toBe('Gần như không đổi');
  });
});
