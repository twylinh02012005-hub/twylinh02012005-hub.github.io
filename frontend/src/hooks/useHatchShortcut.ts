import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { setHatchOpen } from '../features/stowage/stowageSlice';

const isTyping = (target: HTMLElement | null): boolean =>
  !!target && (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable);

/** Phím tắt H: đóng/mở nắp hầm hàng. */
export function useHatchShortcut(): void {
  const dispatch = useAppDispatch();
  const hatchOpen = useAppSelector((state) => state.stowage.hatchOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'h' && event.key !== 'H') return;
      if (isTyping(event.target as HTMLElement | null)) return;
      dispatch(setHatchOpen(!hatchOpen));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, hatchOpen]);
}
