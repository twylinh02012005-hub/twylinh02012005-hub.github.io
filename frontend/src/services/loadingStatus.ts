import type { SafetyAssessment, SafetyCheck } from './safetyAssessment';

export type StatusTone = 'pass' | 'warn' | 'fail' | 'busy' | 'unknown';

/** Một câu tóm tắt trạng thái tải cho người dùng. */
export interface LoadingStatus {
  tone: StatusTone;
  title: string;
  /** Các mục cần kể ra dưới tiêu đề. */
  checks: SafetyCheck[];
  note?: string;
  /** Tàu đang đạt mọi mục; `checks` chỉ là việc phải làm trước khi rời bến. */
  berthed?: boolean;
  /** Cẩu đang chạy, các mục đổi liên tục: chỉ nêu số mục để thẻ không lúc cao lúc thấp. */
  running?: boolean;
}

/** `viewing`: đang tua để xem, số liệu là của đúng lúc đang xem. */
export interface CraneWork { kind: 'load' | 'discharge'; total: number; viewing?: boolean }

/** Các mục chưa đạt. Điều kiện rời bến chỉ xét khi đã làm hàng xong nên bỏ qua trong lúc cẩu chạy. */
export const notableChecks = (checks: SafetyCheck[], lifting: boolean): SafetyCheck[] =>
  checks.filter((c) => c.level !== 'pass' && !(lifting && c.group === 'departure'));

/** Mọi mục đều đạt trừ điều kiện rời bến: tàu nằm cầu vẫn ổn định, các mục đó chỉ là việc phải làm trước khi chạy. */
export const onlyDeparture = ({ level, checks }: SafetyAssessment): boolean =>
  level === 'warn' && checks.every((c) => c.level === 'pass' || c.group === 'departure');

/** Phương án đang xếp mà kết quả cuối không đạt: báo ngay từ đầu, không đợi cẩu xếp xong. Đang tua thì xét lúc đang xem. */
export const doomedPlan = (lift: CraneWork | null, planned: SafetyAssessment | null): SafetyAssessment | null =>
  lift && !lift.viewing && planned?.level === 'fail' ? planned : null;

/** `safety`: trạng thái đang có trên tàu; `planned`: trạng thái khi cẩu xếp xong cả phương án. */
export function loadingStatus(safety: SafetyAssessment | null, planned: SafetyAssessment | null, lift: CraneWork | null): LoadingStatus {
  const doomed = doomedPlan(lift, planned);
  const checks = (doomed ?? safety)?.checks ?? [];
  const notable = notableChecks(checks, !!lift);
  const failed = notable.filter((c) => c.level === 'fail');
  const failures = checks.filter((c) => c.level === 'fail').length;
  // Cẩu đang làm cả loạt: tàu mới có một phần hàng, số liệu còn thay đổi.
  const working = lift && lift.total > 1 ? (lift.kind === 'discharge' ? 'dỡ' : 'xếp') : null;

  if (doomed) return { tone: 'fail', title: `Phương án không đạt ${failures} mục kiểm tra`, checks: failed, note: 'Đang xếp hàng. Đây là kết quả khi xếp xong.' };
  if (working && (safety?.level === 'pass' || safety?.level === 'warn')) {
    const note = !planned ? `Kết quả hiện khi ${working} xong.`
      : planned.level === 'pass' ? 'Phương án này không vi phạm mục nào khi xếp xong.'
        : 'Phương án này không trượt mục nào, nhưng có điểm cần lưu ý khi xếp xong.';
    if (lift?.viewing) return { tone: 'busy', title: `Đang xem lại lúc ${working} hàng`, checks: notable, note: 'Số liệu là của lúc đang xem.' };
    return { tone: 'busy', title: `Đang ${working} hàng`, checks: notable, note, running: true };
  }
  // Đang cẩu một container mà chỉ còn lưu ý lúc rời bến thì chưa có gì để kể ra.
  if (safety && notable.length && onlyDeparture(safety)) {
    return { tone: 'pass', title: 'Tàu ổn định khi nằm cầu', checks: notable, note: 'Cần làm trước khi rời bến:', berthed: true };
  }
  if (safety?.level === 'warn' && notable.length) return { tone: 'warn', title: `Có ${notable.length} điểm cần lưu ý`, checks: notable };
  if (safety?.level === 'pass' || safety?.level === 'warn') return { tone: 'pass', title: 'Đạt các tiêu chí của mô hình', checks: [], note: 'Kết quả mô phỏng, không thay kiểm tra của sĩ quan trên tàu.' };
  if (safety?.level === 'fail') {
    return {
      tone: 'fail',
      title: `Chưa đạt ${failures} mục kiểm tra`,
      checks: failed,
      note: lift?.viewing ? 'Số liệu là của lúc đang xem, chưa phải lúc làm xong.'
        : working ? `Đang ${working} hàng, kết quả còn thay đổi.` : 'Cần điều chỉnh trước khi tiếp tục làm hàng.',
    };
  }
  return { tone: 'unknown', title: 'Chờ dữ liệu', checks: [], note: 'Đang tính toán trạng thái tải.' };
}
