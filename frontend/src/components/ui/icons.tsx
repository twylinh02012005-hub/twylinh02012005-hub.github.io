import clsx from 'clsx';
import { ArrowLeft, ArrowRight, ChevronRight, CircleCheck, CircleDashed, CircleQuestionMark, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CheckLevel } from '../../services/safetyAssessment';

/** Icon đặt giữa dòng chữ: cao bằng cỡ chữ và nằm ngang giữa chữ thường. */
const INLINE = 'inline-block size-[1.05em] shrink-0 align-[-0.16em]';

/** Mũi tên trong câu chữ, vd. "mũi → lái". Chữ gốc vẫn còn cho trình đọc màn hình và khi sao chép. */
export function ArrowInText({ back = false }: { back?: boolean }) {
  const Icon = back ? ArrowLeft : ArrowRight;
  return <span className="relative"><Icon aria-hidden className={INLINE} /><span className="sr-only">{back ? '←' : '→'}</span></span>;
}

export const WarnIcon = ({ className }: { className?: string }) => <TriangleAlert aria-hidden className={clsx(INLINE, className)} />;

const LEVELS: Record<CheckLevel, [LucideIcon, color: string]> = {
  pass: [CircleCheck, 'text-emerald-700 dark:text-emerald-400'],
  warn: [TriangleAlert, 'text-amber-700 dark:text-amber-400'],
  fail: [CircleX, 'text-rose-700 dark:text-rose-400'],
  unknown: [CircleQuestionMark, 'text-slate-600 dark:text-slate-400'],
};

/** Kết quả một mục kiểm tra. Hình khác nhau theo mức nên không phải phân biệt chỉ bằng màu. */
export function LevelIcon({ level, className }: { level: CheckLevel; className?: string }) {
  const [Icon, color] = LEVELS[level];
  return <Icon aria-hidden className={clsx('size-3.5 shrink-0', color, className)} />;
}

/** Việc phải làm trước khi rời bến; tàu đang nằm cầu nên chưa phải cảnh báo. */
export const TodoIcon = ({ className }: { className?: string }) =>
  <CircleDashed aria-hidden className={clsx('size-3.5 shrink-0 text-cyan-700 dark:text-cyan-300', className)} />;

/** Nút mở hoặc gập một phần nội dung. */
export function Disclosure({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle}
      className="flex items-center gap-1 text-left text-xs font-semibold text-slate-700 dark:text-slate-200">
      <ChevronRight aria-hidden className={clsx('size-3.5 shrink-0 transition-transform', open && 'rotate-90')} />
      <span>{children}</span>
    </button>
  );
}

/** Phần xổ xuống của trình duyệt, với chevron thay cho tam giác mặc định. */
export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group/details">
      <summary className="flex list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="size-3.5 shrink-0 transition-transform group-open/details:rotate-90" />{summary}
      </summary>
      {children}
    </details>
  );
}

/** Nét đứt mẫu trong chú giải, cùng kiểu với đường trên hình. */
export const DashSample = () => <svg aria-hidden viewBox="0 0 18 4" className="inline-block h-1 w-[18px] align-middle"><path d="M0 2H18" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 3" /></svg>;
