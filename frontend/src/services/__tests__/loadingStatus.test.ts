import { describe, expect, it } from 'vitest';
import { paceText } from '../cranePace';
import { doomedPlan, loadingStatus, notableChecks } from '../loadingStatus';
import type { CheckLevel, SafetyAssessment, SafetyCheck } from '../safetyAssessment';

const check = (level: CheckLevel, group: SafetyCheck['group'] = 'stability'): SafetyCheck => ({ id: `${group}-${level}`, group, level, message: level });
const result = (level: CheckLevel, ...checks: SafetyCheck[]): SafetyAssessment => ({ level, checks });
const LOAD = { kind: 'load', total: 40 } as const;

describe('câu kết luận về trạng thái tải', () => {
  it('chưa có kết quả thì không nói đạt hay không đạt', () => {
    expect(loadingStatus(null, null, null)).toMatchObject({ tone: 'unknown', title: 'Chờ dữ liệu' });
  });

  it('phương án chắc chắn không đạt thì báo ngay, dù hàng đang trên tàu vẫn đạt', () => {
    const planned = result('fail', check('fail'), check('warn'));
    const status = loadingStatus(result('pass'), planned, LOAD);
    expect(status).toMatchObject({ tone: 'fail', title: 'Phương án không đạt 1 mục kiểm tra' });
    expect(status.checks.map((c) => c.level)).toEqual(['fail']);
    expect(doomedPlan(null, planned)).toBeNull();
  });

  it('đang làm cả loạt thì không kết luận sớm là đạt', () => {
    expect(loadingStatus(result('pass'), result('pass'), LOAD)).toMatchObject({ tone: 'busy', title: 'Đang xếp hàng' });
    expect(loadingStatus(result('pass'), null, { kind: 'discharge', total: 9 }).title).toBe('Đang dỡ hàng');
  });

  it('điều kiện rời bến chỉ kể khi cẩu đã xong, và không bao giờ ghi "Có 0 điểm"', () => {
    const safety = result('warn', check('warn', 'departure'));
    expect(notableChecks(safety.checks, true)).toEqual([]);
    // Chỉ còn việc của lúc rời bến thì tàu vẫn đang ổn định, không phải cảnh báo.
    expect(loadingStatus(safety, null, null)).toMatchObject({ tone: 'pass', title: 'Tàu ổn định khi nằm cầu', berthed: true, checks: safety.checks });
    expect(loadingStatus(result('warn', check('warn', 'departure'), check('warn', 'attitude')), null, null)).toMatchObject({ tone: 'warn', title: 'Có 2 điểm cần lưu ý' });
    expect(loadingStatus(safety, null, { kind: 'load', total: 1 }).title).not.toContain('Có 0');
  });
});

describe('thời gian cẩu', () => {
  it('dưới 90 giây làm tròn 5 giây, còn lại theo phút, không bao giờ là 0', () => {
    expect(paceText(0)).toBe('1 giây');
    expect(paceText(43)).toBe('45 giây');
    expect(paceText(89)).toBe('90 giây');
    expect(paceText(150)).toBe('3 phút');
  });
});
