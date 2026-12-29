import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { toggleFold } from '../../../features/ui/uiSlice';

/** Thẻ có tiêu đề bấm để xổ/thu nội dung. `bare`: chỉ hiện khung thẻ, không có tiêu đề (dùng trong bảng nổi theo tab). */
export function Fold({ title, bare = false, children }: { title: string; bare?: boolean; children: ReactNode }) {
  const dispatch = useAppDispatch();
  const open = !useAppSelector((state) => state.ui.folded[title]);
  if (bare) return <section className="console-card">{children}</section>;
  return (
    <section className="console-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={() => dispatch(toggleFold(title))}>
        <h2>{title}</h2>
        <ChevronDown className={'size-4 shrink-0 opacity-60 transition-transform ' + (open ? '' : '-rotate-90')} />
      </button>
      {open && children}
    </section>
  );
}
