import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { setNotice } from '../../features/stowage/stowageSlice';
import { MathText } from '../math/MathText';

export function Toast() {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.stowage.notice);

  const warning = !!notice?.warning;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => dispatch(setNotice(null)), warning ? 8000 : 3200);
    return () => window.clearTimeout(timer);
  }, [notice, warning, dispatch]);

  if (!notice) return null;
  return (
    <div
      role="status"
      className={`pointer-events-none absolute bottom-4 left-1/2 z-40 w-max max-w-[min(92vw,460px)] -translate-x-1/2 whitespace-pre-line rounded-lg border bg-white/95 px-4 py-2 text-xs shadow-lg backdrop-blur dark:bg-slate-900/95 ${
        warning ? 'border-rose-500/60 text-rose-700 dark:text-rose-300' : 'border-slate-300 text-slate-700 dark:border-white/10 dark:text-slate-100'}`}
    >
      <MathText>{notice.text}</MathText>
      {notice.warning && (
        <p className="mt-0.5 flex gap-1.5 font-medium">
          <TriangleAlert aria-hidden="true" size={14} className="mt-px shrink-0" />
          <span>Cảnh báo: <MathText>{notice.warning}</MathText></span>
        </p>
      )}
    </div>
  );
}
