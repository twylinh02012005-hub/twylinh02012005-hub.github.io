import { describe, expect, it } from 'vitest';
import { describeChange, heelText, shownChange, trimText, type ShipState } from '../changeSummary';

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
  it('mức đổi đúng bằng hiệu của hai số đang hiện', () => {
    // 6,37 → 6,37 và 0,43 → 0,86: trừ số chưa làm tròn sẽ ra +0,01 và +0,42.
    expect(shownChange(6.366, 6.3745, 2)).toBe(0);
    expect(shownChange(0.4349, 0.8551, 2)).toBe(0.43);
    expect(describeChange(ship({ gm: 6.366 }), ship({ displacement: 9_994.7, gm: 6.3745 }))).toBe('Nhẹ đi 5,3 t');
  });
  it('độ chúi và góc nghiêng nói bằng lời, không cần nhớ quy ước dấu', () => {
    expect([trimText(0.86), trimText(-0.18), trimText(0.001)]).toEqual(['Chúi lái 0,86 m', 'Chúi mũi 0,18 m', 'Cân bằng']);
    expect([heelText({ gm: 1, heelDeg: 4.85 }), heelText({ gm: 1, heelDeg: -0.12 }), heelText({ gm: 1, heelDeg: 0.01 }), heelText({ gm: -0.7, heelDeg: 9 })])
      .toEqual(['Nghiêng phải 4,9°', 'Nghiêng trái 0,1°', 'Không nghiêng', 'Mất ổn định']);
  });
});
