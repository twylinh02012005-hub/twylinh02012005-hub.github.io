import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectStowage, setNotice } from '../../features/stowage/stowageSlice';

export function Toast() {
  const dispatch = useAppDispatch();
  const notice = useAppSelector(selectStowage).notice;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => dispatch(setNotice(null)), 3200);
    return () => window.clearTimeout(timer);
  }, [notice, dispatch]);

  if (!notice) return null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-slate-300 bg-white/95 px-4 py-2 text-xs text-slate-700 shadow-lg backdrop-blur dark:border-white/10 dark:bg-slate-900/95 dark:text-slate-100"
    >
      {notice}
    </div>
  );
}
