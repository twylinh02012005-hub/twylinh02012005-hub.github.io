import { overstowed, rowCode } from './autoStow';
import { validateBayPlan } from './bayValidation';
import { FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP, PROPELLER_TOP } from './shipConstants';
import { isUnstable, UNSTABLE_LABEL } from './loadingStability';
import { displayBayNumber, overloadedStacks, STACK_LIMITS, type CargoContainer } from './stowage';
import { BLIND_LIMIT } from './visibility';
import type { ImoCriterion, OpsResult, StrengthResult, WeatherResult } from '../types/ship';
import { formatNumber } from '../utils/math';

/** Ngưỡng tư thế của mô hình (dùng để học tập, không phải quy định của quy phạm). */
export const HEEL_WARN = 1.5;
export const HEEL_FAIL = 3;
export const TRIM_BY_BOW_WARN = 0.5;
/**
 * Điều kiện rời bến khi tàu nhẹ, mượn từ MARPOL Phụ lục I, quy định 18 (viết cho tàu dầu) làm mức tham khảo:
 * mớn giữa tàu ít nhất 2 + 0,02·L, chúi lái không quá 1,5% L, chân vịt ngập hết.
 */
export const MIN_MID_DRAFT = 2 + 0.02 * FEEDER_LPP;
export const MAX_STERN_TRIM = 0.015 * FEEDER_LPP;
/** Chu kỳ lắc ngắn hơn mức này (s) thì tàu lắc giật, chằng buộc hàng boong chịu lực lớn. Ngưỡng của mô hình. */
export const MIN_ROLL_PERIOD = 8;
/** Cảnh báo khi mômen vượt tỷ lệ này của giới hạn tham chiếu. */
export const STRENGTH_WARN = 0.9;

export type CheckLevel = 'pass' | 'warn' | 'fail' | 'unknown';
export type CheckGroup = 'stability' | 'attitude' | 'draft' | 'geometry' | 'visibility' | 'strength' | 'departure';

export interface SafetyCheck {
  id: string;
  group: CheckGroup;
  level: CheckLevel;
  message: string;
}

export interface SafetyInput {
  containers: CargoContainer[];
  ops: OpsResult;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  strength: StrengthResult | null;
  /** Vùng khuất trước mũi (m). */
  blind: number | null;
  /** Khoảng nước dưới ki (m). */
  clearance: number | null;
  berthDepth: number;
}

/** Trạng thái tải khi cẩu xếp xong cả phương án: đủ để đánh giá, trừ phần phụ thuộc cầu bến. */
export type PlannedLoading = Omit<SafetyInput, 'clearance' | 'berthDepth'>;

export interface SafetyAssessment {
  level: CheckLevel;
  checks: SafetyCheck[];
}

/**
 * Đánh giá trạng thái tải hiện tại. Kết quả chỉ phụ thuộc hàng, két và nước; không phụ thuộc
 * kịch bản đã nạp.
 */
export function assessLoading(input: SafetyInput): SafetyAssessment {
  const { containers, ops, criteria, weather, strength, blind, clearance, berthDepth } = input;
  const checks: SafetyCheck[] = [];
  const add = (id: string, group: CheckGroup, level: CheckLevel, message: string) =>
    checks.push({ id, group, level, message });

  const failed = criteria.filter((c) => !Number.isFinite(c.value) || !c.pass);
  if (!criteria.length) add('imo', 'stability', 'unknown', 'Chưa tính xong tiêu chí ổn định IMO 2.2.');
  else add('imo', 'stability', failed.length ? 'fail' : 'pass', failed.length
    ? `Đạt ${criteria.length - failed.length}/${criteria.length} tiêu chí ổn định IMO 2.2.`
    : `Đạt ${criteria.length}/${criteria.length} tiêu chí ổn định IMO 2.2.`);
  if (!weather) add('weather', 'stability', 'unknown', 'Chưa tính xong tiêu chuẩn thời tiết QCVN 21.');
  else add('weather', 'stability', weather.pass ? 'pass' : 'fail',
    `${weather.pass ? 'Đạt' : 'Không đạt'} tiêu chuẩn thời tiết QCVN 21.`);

  const heel = Math.abs(ops.heelDeg);
  const side = ops.heelDeg > 0 ? 'phải' : 'trái';
  if (isUnstable(ops.gm)) add('heel', 'attitude', 'fail', `${UNSTABLE_LABEL}: GM = ${formatNumber(ops.gm, 2)} m, tàu không giữ được tư thế thẳng.`);
  else add('heel', 'attitude', heel > HEEL_FAIL ? 'fail' : heel >= HEEL_WARN ? 'warn' : 'pass', heel >= HEEL_WARN
    ? `Nghiêng ${formatNumber(heel, 1)}° về mạn ${side} (ngưỡng mô hình ${HEEL_FAIL}°). Chuyển hàng hoặc bơm két để cân bằng.`
    : `Góc nghiêng ${formatNumber(heel, 1)}°.`);
  const byBow = -ops.trimByStern;
  add('trim', 'attitude', byBow > TRIM_BY_BOW_WARN ? 'warn' : 'pass', byBow > TRIM_BY_BOW_WARN
    ? `Tàu chúi mũi ${formatNumber(byBow, 2)} m.`
    : byBow > 0 ? `Độ chúi mũi ${formatNumber(byBow, 2)} m.` : `Độ chúi lái ${formatNumber(-byBow, 2)} m.`);

  const draft = Math.max(ops.draftBow, ops.draftStern);
  add('design-draft', 'draft', draft > FEEDER_DESIGN_DRAFT ? 'fail' : 'pass',
    `Mớn lớn nhất ${formatNumber(draft, 2)} m, ${draft > FEEDER_DESIGN_DRAFT ? 'vượt' : 'không vượt'} mớn thiết kế ${formatNumber(FEEDER_DESIGN_DRAFT, 2)} m.`);
  if (!ops.afloat) add('sunk', 'draft', 'fail',
    `Nước đã ngập boong: tàu nặng ${formatNumber(ops.displacement, 0)} t, vượt sức nổi của vỏ. Tàu thật sẽ chìm, các số liệu khác chỉ để tham khảo.`);
  else if (draft > FEEDER_DEPTH) add('sunk', 'draft', 'fail',
    `Nước đã ngập boong: mớn ${formatNumber(draft, 2)} m, chiều cao mạn chỉ ${formatNumber(FEEDER_DEPTH, 1)} m. Tàu thật sẽ chìm, các số liệu khác chỉ để tham khảo.`);
  if (draft > berthDepth) add('berth', 'draft', 'fail', `Mớn lớn nhất vượt độ sâu bến ${formatNumber(berthDepth, 1)} m.`);
  if (clearance !== null && clearance <= 0) add('clearance', 'draft', 'fail', 'Không còn khoảng nước dưới ki, tàu chạm đáy mô phỏng.');

  const midDraft = (ops.draftBow + ops.draftStern) / 2;
  const light = (id: string, bad: boolean, warning: string, fine: string) => add(id, 'departure', bad ? 'warn' : 'pass', bad ? warning : fine);
  light('stern-trim', ops.trimByStern > MAX_STERN_TRIM,
    `Chúi lái ${formatNumber(ops.trimByStern, 2)} m, quá ${formatNumber(MAX_STERN_TRIM, 2)} m (1,5% chiều dài tàu). Bơm thêm nước dằn phía mũi.`,
    `Chúi lái không quá ${formatNumber(MAX_STERN_TRIM, 2)} m.`);
  light('propeller', ops.draftStern < PROPELLER_TOP,
    `Chân vịt chưa ngập hết: mớn lái ${formatNumber(ops.draftStern, 2)} m, cần ít nhất ${formatNumber(PROPELLER_TOP, 2)} m.`,
    'Chân vịt ngập hết.');
  light('light-draft', midDraft < MIN_MID_DRAFT,
    `Tàu nổi quá cao: mớn giữa ${formatNumber(midDraft, 2)} m, cần ít nhất ${formatNumber(MIN_MID_DRAFT, 2)} m. Bơm thêm nước dằn trước khi rời bến.`,
    `Mớn giữa ${formatNumber(midDraft, 2)} m, đủ để rời bến.`);
  const stiff = containers.some((c) => c.zone === 'deck') && !isUnstable(ops.gm) && ops.rollPeriod < MIN_ROLL_PERIOD;
  light('stiff', stiff,
    `GM lớn (${formatNumber(ops.gm, 2)} m), chu kỳ lắc chỉ ${formatNumber(ops.rollPeriod, 1)} s: tàu lắc giật, dây chằng hàng boong chịu lực lớn.`,
    'Chu kỳ lắc phù hợp với hàng trên boong.');

  const issues = validateBayPlan(containers);
  add('bay-plan', 'geometry', issues.length ? 'fail' : 'pass', issues.length
    ? `Sơ đồ Bay–Row–Tier có ${issues.length} lỗi: ${issues[0].message}.`
    : 'Vị trí Bay–Row–Tier hợp lệ.');

  const heavy = overloadedStacks(containers);
  add('stack-load', 'geometry', heavy.length ? 'fail' : 'pass', heavy.length
    ? `${heavy.length} chồng quá tải. Nặng nhất: Bay ${String(displayBayNumber(heavy[0].bay)).padStart(2, '0')}, Row ${rowCode(heavy[0].row)}, ${heavy[0].zone === 'hold' ? 'trong hầm' : 'trên boong'} ${formatNumber(heavy[0].load, 1)} t, giới hạn ${STACK_LIMITS[heavy[0].zone]} t.`
    : 'Không có chồng nào quá tải.');
  const blocked = overstowed(containers).length;
  add('restow', 'geometry', blocked ? 'warn' : 'pass', blocked
    ? `${blocked} container bị hàng của cảng ghé sau đè lên. Đến cảng phải đảo chuyển mới dỡ được.`
    : 'Không có hàng bị cảng ghé sau đè lên.');

  if (blind === null) add('visibility', 'visibility', 'unknown', 'Chưa tính xong tầm nhìn buồng lái.');
  else add('visibility', 'visibility', blind > BLIND_LIMIT ? 'fail' : 'pass', Number.isFinite(blind)
    ? `Vùng khuất trước mũi ${formatNumber(blind, 0)} m, giới hạn ${BLIND_LIMIT} m (SOLAS V/22).`
    : `Hàng boong cao ngang hoặc hơn tầm mắt ở buồng lái, che hết mặt biển trước mũi (giới hạn ${BLIND_LIMIT} m, SOLAS V/22).`);

  const peak = strength?.governing;
  if (!peak) add('bending', 'strength', 'unknown', 'Chưa tính được mômen uốn dọc.');
  else add('bending', 'strength', peak.usage > 1 ? 'fail' : peak.usage > STRENGTH_WARN ? 'warn' : 'pass',
    `Mômen ${peak.value >= 0 ? 'vồng' : 'võng'} bằng ${formatNumber(peak.usage * 100, 0)}% giới hạn tham chiếu tại x = ${formatNumber(peak.x, 0)} m từ AP.`);

  const has = (level: CheckLevel) => checks.some((c) => c.level === level);
  return { level: has('fail') ? 'fail' : has('unknown') ? 'unknown' : has('warn') ? 'warn' : 'pass', checks };
}
