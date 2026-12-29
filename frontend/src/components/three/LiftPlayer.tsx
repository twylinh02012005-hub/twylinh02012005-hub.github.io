import { Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward, X, type LucideIcon } from 'lucide-react';
import type { CraneSpeed } from '../../features/stowage/stowageSlice';
import { useLiftPlayer } from '../../hooks/useLiftPlayer';
import type { GmTone } from '../../services/liftTimeline';
import { formatFixed } from '../../utils/math';
import { MathText } from '../math/MathText';

const SPEEDS: [CraneSpeed, string][] = [[1, '1×'], [4, '4×'], [16, '16×'], [64, '64×']];
const TONES: Record<GmTone, string> = {
  good: 'bg-emerald-500/70',
  low: 'bg-amber-500',
  unstable: 'bg-rose-600',
};
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500';

function IconButton({ icon: Icon, label, onClick, disabled, primary }: {
  icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean; primary?: boolean;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className={`fx-press grid size-8 shrink-0 place-items-center rounded-lg disabled:opacity-35 ${FOCUS} ${primary
        ? 'bg-cyan-700 text-white hover:bg-cyan-600' : 'hover:bg-cyan-500/15'}`}>
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

const percent = (ratio: number) => `${ratio * 100}%`;

/** Thanh chạy, dừng và tua lượt cẩu, nằm dưới khung 3D. */
export function LiftPlayer() {
  const player = useLiftPlayer();
  if (!player) return null;
  const { kind, done, total, playing, finished, viewing, speed, spans, marks, place, lowest, left } = player;
  const verb = kind === 'discharge' ? 'dỡ' : 'xếp';
  const state = finished ? `Đã ${verb}` : viewing ? `Xem lại lúc ${verb}` : `Đang ${verb}`;

  return (
    <div role="group" aria-label="Thanh xem xếp dỡ"
      className="@container fx-window-in pointer-events-auto mx-auto w-full max-w-[720px] rounded-xl border border-slate-300/60 bg-white/95 px-3 pb-2 pt-1.5 text-xs text-slate-700 shadow-lg backdrop-blur dark:border-white/10 dark:bg-slate-900/95 dark:text-slate-200">
      <div className="lift-track relative h-6">
        {/* Nền thanh thụt vào nửa nút kéo, để màu và vạch trùng với tâm nút. */}
        <div aria-hidden className="absolute inset-x-2 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-300 dark:bg-slate-600">
          {spans.map(({ tone, from, to }) => <i key={from} className={`absolute inset-y-0 ${TONES[tone]}`} style={{ left: percent(from), width: percent(to - from) }} />)}
          <i className="absolute inset-y-0 right-0 bg-white/60 dark:bg-slate-900/60" style={{ left: percent(done / total) }} />
        </div>
        <div aria-hidden className="absolute inset-x-2 inset-y-1">
          {marks.map((ratio) => <i key={ratio} className="absolute inset-y-0 w-px bg-slate-500/60 dark:bg-slate-300/50" style={{ left: percent(ratio) }} />)}
        </div>
        <input type="range" aria-label={`Vị trí trong lượt ${verb}`} aria-valuetext={`${done} trên ${total} container, ${place}`}
          min={0} max={total} step={1} value={done}
          onChange={(event) => player.seek(Number(event.target.value))}
          onPointerDown={player.grab} onPointerUp={player.release} onPointerCancel={player.release} />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="order-1 flex items-center">
          <IconButton icon={SkipBack} label="Về đầu" onClick={() => player.seek(0)} disabled={!done} />
          <IconButton icon={StepBack} label="Lùi một container" onClick={() => player.seek(done - 1)} disabled={!done} />
          <IconButton primary icon={finished ? RotateCcw : playing ? Pause : Play} label={finished ? 'Chạy lại từ đầu' : playing ? 'Tạm dừng' : 'Tiếp tục'} onClick={player.toggle} />
          <IconButton icon={StepForward} label="Tới một container" onClick={() => player.seek(done + 1)} disabled={finished} />
          <IconButton icon={SkipForward} label={kind === 'discharge' ? 'Dỡ xong ngay' : 'Xếp xong ngay'} onClick={player.finish} disabled={finished} />
        </div>
        {/* Khung hẹp (điện thoại): nút và tốc độ một hàng, chữ một hàng, để không che mất tàu. */}
        <i aria-hidden className="order-3 h-0 basis-full @2xl:hidden" />
        <p className="order-4 min-w-0 flex-1 tabular-nums @2xl:order-2">
          <span role="status">{state} {done}/{total} container</span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{place}{left && ` · còn khoảng ${left}`}</span>
        </p>
        {lowest && (
          <button type="button" title="Tua tới lúc GM thấp nhất" onClick={() => player.seek(lowest.at)}
            className={`order-5 rounded-md px-2 py-1 text-[11px] hover:bg-cyan-500/15 ${FOCUS}`}>
            <MathText>{`GM thấp nhất ${formatFixed(lowest.gm)} m`}</MathText>
          </button>
        )}
        <div role="group" aria-label="Tốc độ cẩu" className="order-2 ml-auto flex rounded-lg bg-slate-500/10 p-0.5 @2xl:order-6 @2xl:ml-0">
          {SPEEDS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={speed === value} onClick={() => player.setSpeed(value)}
              className={`rounded-md px-1.5 py-1 font-medium @2xl:px-2 tabular-nums hover:bg-cyan-500/15 aria-pressed:bg-cyan-700 aria-pressed:text-white ${FOCUS}`}>
              {label}
            </button>
          ))}
        </div>
        {finished && <div className="order-7"><IconButton icon={X} label="Đóng thanh xem xếp dỡ" onClick={player.close} /></div>}
      </div>
    </div>
  );
}
