import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { toggleFold } from '../../../features/ui/uiSlice';
import { usePresence } from '../../../hooks/usePresence';

/** Thẻ có tiêu đề bấm để xổ/thu nội dung. `bare`: chỉ hiện khung thẻ, không có tiêu đề (dùng trong bảng nổi theo tab). */
export function Fold({ title, bare = false, children }: { title: string; bare?: boolean; children: ReactNode }) {
  const dispatch = useAppDispatch();
  const open = !useAppSelector((state) => state.ui.folded[title]);
  const body = usePresence(open ? title : null);
  // Lúc mở trang các thẻ hiện ngay, chỉ chạy hiệu ứng khi người dùng bấm.
  const [touched, setTouched] = useState(false);
  if (bare) return <section className="console-card fx-fade-in">{children}</section>;
  const toggle = () => { setTouched(true); dispatch(toggleFold(title)); };
  return (
    <section className="console-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={toggle}>
        <h2>{title}</h2>
        <ChevronDown className={'size-4 shrink-0 opacity-60 transition-transform ' + (open ? '' : '-rotate-90')} />
      </button>
      {body && (
        <div inert={body.leaving} className={clsx('fx-fold', body.leaving ? 'fx-fold-out' : touched && 'fx-fold-in')}>
          <div className="fold-body">{children}</div>
        </div>
      )}
    </section>
  );
}
