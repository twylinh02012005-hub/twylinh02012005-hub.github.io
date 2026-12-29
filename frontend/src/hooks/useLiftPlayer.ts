import { useMemo, useRef } from 'react';
import { useAppDispatch, useAppSelector, useAppStore } from '../app/hooks';
import { closeRun, completeCrane, pauseCrane, seekCrane, setCraneSpeed, type CraneSpeed } from '../features/stowage/stowageSlice';
import { cargoPerSecond, paceText } from '../services/cranePace';
import { runMarks, toneSpans } from '../services/liftTimeline';
import { displayBayNumber } from '../services/stowage';

/** Có lượt cẩu để chạy hoặc xem lại không. Một container thì không có gì để tua. */
export const usePlayerShown = (): boolean =>
  useAppSelector(({ stowage: { lift, lastRun } }) => (lift ? lift.total : lastRun?.order.length ?? 0) > 1);

/**
 * Thanh xem lại đọc thẳng store để chạy sát với hình 3D; các bảng số liệu vẫn đổi theo nhịp của bộ tính.
 */
export function useLiftPlayer() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const lift = useAppSelector((state) => state.stowage.lift);
  const lastRun = useAppSelector((state) => state.stowage.lastRun);
  const speed = useAppSelector((state) => state.stowage.speed);
  const track = useAppSelector((state) => state.dossier.track);
  /** Đang chạy lúc bắt đầu kéo thì thả ra chạy tiếp. */
  const resume = useRef(false);
  const spans = useMemo(() => (track ? toneSpans(track) : []), [track]);

  const order = lift ? [...lift.done, ...lift.queue] : lastRun?.order ?? [];
  if (order.length < 2) return null;
  const total = order.length;
  const done = lift ? lift.done.length : total;
  const kind = lift?.kind ?? lastRun!.kind;
  const playing = !!lift && !lift.paused;
  const at = order[Math.min(done, total - 1)];
  const seek = (n: number) => dispatch(seekCrane(n));

  return {
    kind, done, total, playing, speed, spans,
    finished: !lift,
    viewing: !!lift?.viewing,
    place: `Bay ${String(displayBayNumber(at.bay)).padStart(2, '0')}, ${at.zone === 'hold' ? 'hầm' : 'boong'}`,
    marks: runMarks(order).map((n) => n / total),
    // Đường GM của lượt trước còn đó cho tới khi lượt mới tính xong.
    lowest: track && track.points[track.points.length - 1].at === total ? track.lowest : null,
    left: lift && speed ? paceText(lift.queue.length / cargoPerSecond(speed, !!lift.bulk)) : null,
    seek,
    toggle: () => {
      // Đã xong thì chạy lại từ đầu.
      if (!lift) seek(0);
      dispatch(pauseCrane());
    },
    finish: () => dispatch(completeCrane()),
    close: () => dispatch(closeRun()),
    setSpeed: (next: CraneSpeed) => dispatch(setCraneSpeed(next)),
    grab: () => { resume.current = playing; },
    release: () => {
      // Bấm mà không kéo thì lượt cẩu vẫn đang chạy, không được đảo thành dừng.
      if (resume.current && store.getState().stowage.lift?.paused) dispatch(pauseCrane());
      resume.current = false;
    },
  };
}
export type LiftPlayerView = NonNullable<ReturnType<typeof useLiftPlayer>>;
